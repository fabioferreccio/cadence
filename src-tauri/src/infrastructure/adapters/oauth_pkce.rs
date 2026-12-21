use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use rand::RngCore;
use reqwest::Client;
use serde::Deserialize;
use sha2::{Digest, Sha256};
use tokio::net::TcpListener;
use url::Url;

use crate::application::error::AppError;

/// RFC 7636 PKCE S256 challenge bundle (zero embedded `client_secret`).
#[derive(Debug, Clone)]
pub struct PkceChallenge {
    pub code_verifier: String,
    pub code_challenge: String,
    pub code_challenge_method: &'static str,
    pub state: String,
}

impl PkceChallenge {
    pub fn generate() -> Self {
        let mut verifier_bytes = [0u8; 32];
        let mut state_bytes = [0u8; 16];
        let mut rng = rand::thread_rng();
        rng.fill_bytes(&mut verifier_bytes);
        rng.fill_bytes(&mut state_bytes);

        let code_verifier = URL_SAFE_NO_PAD.encode(verifier_bytes);
        let code_challenge = compute_s256_challenge(&code_verifier);
        let state = URL_SAFE_NO_PAD.encode(state_bytes);

        Self {
            code_verifier,
            code_challenge,
            code_challenge_method: "S256",
            state,
        }
    }

    pub fn from_verifier_and_state(code_verifier: String, state: String) -> Self {
        let code_challenge = compute_s256_challenge(&code_verifier);
        Self {
            code_verifier,
            code_challenge,
            code_challenge_method: "S256",
            state,
        }
    }
}

pub fn compute_s256_challenge(code_verifier: &str) -> String {
    let digest = Sha256::digest(code_verifier.as_bytes());
    URL_SAFE_NO_PAD.encode(digest)
}

/// Builds an OAuth 2.0 Authorization Code + PKCE URL without any `client_secret`.
pub fn build_authorization_url(
    auth_endpoint: &str,
    client_id: &str,
    redirect_uri: &str,
    scope: &str,
    pkce: &PkceChallenge,
) -> Result<String, AppError> {
    let mut url = Url::parse(auth_endpoint)
        .map_err(|e| AppError::Validation(format!("invalid OAuth auth endpoint: {e}")))?;
    url.query_pairs_mut()
        .append_pair("response_type", "code")
        .append_pair("client_id", client_id)
        .append_pair("redirect_uri", redirect_uri)
        .append_pair("scope", scope)
        .append_pair("code_challenge", &pkce.code_challenge)
        .append_pair("code_challenge_method", pkce.code_challenge_method)
        .append_pair("state", &pkce.state);
    Ok(url.to_string())
}

/// Binds an ephemeral localhost loopback TCP listener on `127.0.0.1:0` for OAuth PKCE redirects.
pub async fn bind_loopback_listener() -> Result<(TcpListener, u16), AppError> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .await
        .map_err(|e| AppError::Provider(format!("failed to bind OAuth loopback listener: {e}")))?;
    let port = listener
        .local_addr()
        .map_err(|e| AppError::Provider(format!("failed to read loopback port: {e}")))?
        .port();
    Ok((listener, port))
}

/// Parses an HTTP loopback redirect request line and verifies the CSRF `state` nonce.
pub fn parse_callback_query(request_line: &str, expected_state: &str) -> Result<String, AppError> {
    let path_and_query = request_line
        .split_whitespace()
        .nth(1)
        .ok_or_else(|| AppError::Validation("malformed OAuth callback request".to_string()))?;
    let parsed = Url::parse(&format!("http://127.0.0.1{path_and_query}"))
        .map_err(|e| AppError::Validation(format!("invalid OAuth callback URL: {e}")))?;

    let mut code: Option<String> = None;
    let mut state: Option<String> = None;
    let mut error: Option<String> = None;

    for (k, v) in parsed.query_pairs() {
        match k.as_ref() {
            "code" => code = Some(v.into_owned()),
            "state" => state = Some(v.into_owned()),
            "error" => error = Some(v.into_owned()),
            _ => {}
        }
    }

    if let Some(err) = error {
        return Err(AppError::Provider(format!(
            "OAuth authorization denied: {err}"
        )));
    }

    let got_state = state.ok_or_else(|| AppError::Validation("missing OAuth state".to_string()))?;
    if got_state != expected_state {
        return Err(AppError::Validation("OAuth state mismatch".to_string()));
    }

    code.ok_or_else(|| AppError::Validation("missing OAuth authorization code".to_string()))
}

#[derive(Debug, Clone, Deserialize)]
pub struct OAuthTokenResponse {
    pub access_token: String,
    pub refresh_token: Option<String>,
    pub expires_in: Option<i64>,
}

/// Exchanges an authorization code using PKCE `code_verifier` (strictly public client — no secret).
pub async fn exchange_code_for_tokens(
    client: &Client,
    token_endpoint: &str,
    client_id: &str,
    code: &str,
    redirect_uri: &str,
    code_verifier: &str,
) -> Result<OAuthTokenResponse, AppError> {
    let resp = client
        .post(token_endpoint)
        .form(&[
            ("grant_type", "authorization_code"),
            ("client_id", client_id),
            ("code", code),
            ("redirect_uri", redirect_uri),
            ("code_verifier", code_verifier),
        ])
        .send()
        .await
        .map_err(|e| AppError::Provider(format!("OAuth token exchange failed: {e}")))?;

    if !resp.status().is_success() {
        return Err(AppError::Provider(format!(
            "OAuth token exchange returned HTTP {}",
            resp.status()
        )));
    }

    resp.json::<OAuthTokenResponse>()
        .await
        .map_err(|e| AppError::Provider(format!("invalid OAuth token response: {e}")))
}

/// Refreshes an OAuth access token using a refresh token (strictly public client — no secret).
pub async fn refresh_access_token(
    client: &Client,
    token_endpoint: &str,
    client_id: &str,
    refresh_token: &str,
) -> Result<OAuthTokenResponse, AppError> {
    let resp = client
        .post(token_endpoint)
        .form(&[
            ("grant_type", "refresh_token"),
            ("client_id", client_id),
            ("refresh_token", refresh_token),
        ])
        .send()
        .await
        .map_err(|e| AppError::Provider(format!("OAuth token refresh failed: {e}")))?;

    if resp.status().as_u16() == 400
        || resp.status().as_u16() == 401
        || resp.status().as_u16() == 403
    {
        return Err(AppError::AuthExpired("refresh token rejected".to_string()));
    }
    if !resp.status().is_success() {
        return Err(AppError::Provider(format!(
            "OAuth token refresh returned HTTP {}",
            resp.status()
        )));
    }

    resp.json::<OAuthTokenResponse>()
        .await
        .map_err(|e| AppError::Provider(format!("invalid OAuth refresh response: {e}")))
}
