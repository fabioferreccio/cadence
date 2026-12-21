pub mod clock;
pub mod google_calendar;
pub mod holidays;
pub mod ics;
pub mod keychain;
pub mod local_ai;
pub mod oauth_pkce;
pub mod outlook_calendar;

#[cfg(test)]
mod tests;

pub use clock::{FakeClock, SystemClock};
pub use google_calendar::GoogleCalendarAdapter;
pub use holidays::{
    parse_brasilapi_json, parse_nager_date_json, HolidayProvider, PublicHolidayAdapter,
};
pub use ics::{parse_ics, IcsFeedAdapter};
pub use keychain::{InMemorySecretStore, OsKeychainSecretStore};
pub use local_ai::{
    build_provider_from_config, build_rebalance_prompt_payload, seed_skill_files_best_effort,
    LocalAiDecisionOutcome, LocalAiRouter, NoOpDeterministicFallback, OllamaAdapter,
    OpenAICompatibleLocalAdapter, DEFAULT_LOCAL_AI_TIMEOUT,
};
pub use oauth_pkce::{
    bind_loopback_listener, build_authorization_url, exchange_code_for_tokens,
    parse_callback_query, refresh_access_token, OAuthTokenResponse, PkceChallenge,
};
pub use outlook_calendar::OutlookCalendarAdapter;
