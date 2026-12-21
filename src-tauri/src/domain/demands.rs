use std::cmp::Ordering;
use std::str::FromStr;

use serde::{Deserialize, Serialize};

use crate::domain::ai::wrap_untrusted_input;
use crate::domain::settings::Locale;
use crate::domain::tasks::DomainTask;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum DemandUrgency {
    Normal,
    UrgentSuggested,
}

impl DemandUrgency {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Normal => "normal",
            Self::UrgentSuggested => "urgent_suggested",
        }
    }
}

impl FromStr for DemandUrgency {
    type Err = ();

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "normal" => Ok(Self::Normal),
            "urgent_suggested" => Ok(Self::UrgentSuggested),
            _ => Err(()),
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum DemandStatus {
    Queued,
    InProgress,
    Done,
    Deferred,
}

impl DemandStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Queued => "queued",
            Self::InProgress => "in_progress",
            Self::Done => "done",
            Self::Deferred => "deferred",
        }
    }
}

impl FromStr for DemandStatus {
    type Err = ();

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "queued" => Ok(Self::Queued),
            "in_progress" => Ok(Self::InProgress),
            "done" => Ok(Self::Done),
            "deferred" => Ok(Self::Deferred),
            _ => Err(()),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DomainDemand {
    pub id: String,
    pub received_at: String,
    pub status: DemandStatus,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DemandReplyOption {
    pub tone: String,
    pub text: String,
}

/// Strict FIFO comparator: `received_at ASC`, then `id ASC`.
pub fn compare_demands_fifo(a: &DomainDemand, b: &DomainDemand) -> Ordering {
    a.received_at
        .cmp(&b.received_at)
        .then_with(|| a.id.cmp(&b.id))
}

pub fn sort_demands_fifo(demands: &mut [DomainDemand]) {
    demands.sort_by(compare_demands_fifo);
}

fn sanitize_label(raw: &str, fallback: &str) -> String {
    let cleaned: String = raw
        .chars()
        .filter(|c| !c.is_control() && *c != '<' && *c != '>')
        .take(64)
        .collect();
    let trimmed = cleaned.trim();
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed.to_string()
    }
}

/// Deterministic 3-option reply drafter (`Quick ETA`, `Technical Update`, `Clarify`)
/// localized for `pt-BR | en | es | it`. Never echoes untrusted `preview` text verbatim.
pub fn draft_replies_deterministic(
    requester: &str,
    channel_label: Option<&str>,
    _preview: &str,
    locale: Locale,
    next_free_hhmm: Option<&str>,
    linked_task_label: Option<&str>,
) -> Vec<DemandReplyOption> {
    let who = sanitize_label(requester, "team");
    let eta = next_free_hhmm
        .map(|s| sanitize_label(s, ""))
        .filter(|s| !s.is_empty());
    let task = linked_task_label
        .map(|s| sanitize_label(s, ""))
        .filter(|s| !s.is_empty());
    let channel = channel_label
        .map(|s| sanitize_label(s, ""))
        .filter(|s| !s.is_empty());

    match locale {
        Locale::PtBr => {
            let eta_text = match eta {
                Some(ref t) => format!(
                    "Oi {who}, recebi sua mensagem! Estou em um bloco de foco agora e olho isso assim que liberar às {t}."
                ),
                None => format!(
                    "Oi {who}, recebi sua mensagem! Estou em um bloco de foco agora e olho isso no meu próximo horário livre."
                ),
            };
            let tech_text = match task {
                Some(ref tk) => format!(
                    "Oi {who}, obrigado pelo aviso. Já estou acompanhando isso junto com a tarefa {tk} e trago uma atualização técnica em breve."
                ),
                None => format!(
                    "Oi {who}, obrigado pelo aviso. Vou analisar os detalhes técnicos logo após concluir o bloco atual e retorno com o status."
                ),
            };
            let clarify_text = match channel {
                Some(ref ch) => format!(
                    "Oi {who}, para agilizar por aqui em {ch}, você pode compartilhar os passos de reprodução ou o link relacionado?"
                ),
                None => format!(
                    "Oi {who}, para eu priorizar corretamente, você pode compartilhar mais contexto ou o link relacionado?"
                ),
            };
            vec![
                DemandReplyOption {
                    tone: "Quick ETA".to_string(),
                    text: eta_text,
                },
                DemandReplyOption {
                    tone: "Technical Update".to_string(),
                    text: tech_text,
                },
                DemandReplyOption {
                    tone: "Clarify".to_string(),
                    text: clarify_text,
                },
            ]
        }
        Locale::En => {
            let eta_text = match eta {
                Some(ref t) => format!(
                    "Hi {who}, got your message! I'm currently in a focus block and will look into this at {t}."
                ),
                None => format!(
                    "Hi {who}, got your message! I'm currently in a focus block and will look into this in my next free slot."
                ),
            };
            let tech_text = match task {
                Some(ref tk) => format!(
                    "Hi {who}, thanks for flagging this. I'm tracking it alongside {tk} and will share a technical update shortly."
                ),
                None => format!(
                    "Hi {who}, thanks for flagging this. I'll review the technical details right after my current block and follow up."
                ),
            };
            let clarify_text = match channel {
                Some(ref ch) => format!(
                    "Hi {who}, to help me triage this in {ch}, could you share reproduction steps or the relevant link?"
                ),
                None => format!(
                    "Hi {who}, to help me triage this quickly, could you share a bit more context or the relevant link?"
                ),
            };
            vec![
                DemandReplyOption {
                    tone: "Quick ETA".to_string(),
                    text: eta_text,
                },
                DemandReplyOption {
                    tone: "Technical Update".to_string(),
                    text: tech_text,
                },
                DemandReplyOption {
                    tone: "Clarify".to_string(),
                    text: clarify_text,
                },
            ]
        }
        Locale::Es => {
            let eta_text = match eta {
                Some(ref t) => format!(
                    "Hola {who}, recibí tu mensaje. Estoy en un bloque de enfoque ahora y lo reviso a las {t}."
                ),
                None => format!(
                    "Hola {who}, recibí tu mensaje. Estoy en un bloque de enfoque ahora y lo reviso en mi próximo espacio libre."
                ),
            };
            let tech_text = match task {
                Some(ref tk) => format!(
                    "Hola {who}, gracias por avisar. Lo estoy siguiendo junto con {tk} y te comparto una actualización técnica pronto."
                ),
                None => format!(
                    "Hola {who}, gracias por avisar. Revisaré los detalles técnicos al terminar mi bloque actual y te actualizo."
                ),
            };
            let clarify_text = match channel {
                Some(ref ch) => format!(
                    "Hola {who}, para agilizarlo en {ch}, ¿podrías compartir los pasos de reproducción o el enlace relacionado?"
                ),
                None => format!(
                    "Hola {who}, para priorizarlo bien, ¿podrías compartir un poco más de contexto o el enlace relacionado?"
                ),
            };
            vec![
                DemandReplyOption {
                    tone: "Quick ETA".to_string(),
                    text: eta_text,
                },
                DemandReplyOption {
                    tone: "Technical Update".to_string(),
                    text: tech_text,
                },
                DemandReplyOption {
                    tone: "Clarify".to_string(),
                    text: clarify_text,
                },
            ]
        }
        Locale::It => {
            let eta_text = match eta {
                Some(ref t) => format!(
                    "Ciao {who}, ho ricevuto il messaggio! Sono in un blocco di focus e lo controllo alle {t}."
                ),
                None => format!(
                    "Ciao {who}, ho ricevuto il messaggio! Sono in un blocco di focus e lo controllo nel mio prossimo slot libero."
                ),
            };
            let tech_text = match task {
                Some(ref tk) => format!(
                    "Ciao {who}, grazie per la segnalazione. Lo sto seguendo insieme a {tk} e ti aggiorno presto."
                ),
                None => format!(
                    "Ciao {who}, grazie per la segnalazione. Verifico i dettagli tecnici appena termino il blocco attuale e ti aggiorno."
                ),
            };
            let clarify_text = match channel {
                Some(ref ch) => format!(
                    "Ciao {who}, per velocizzare in {ch}, potresti condividere i passaggi di riproduzione o il link correlato?"
                ),
                None => format!(
                    "Ciao {who}, per aiutarmi a valutare la priorità, potresti condividere più contesto o il link correlato?"
                ),
            };
            vec![
                DemandReplyOption {
                    tone: "Quick ETA".to_string(),
                    text: eta_text,
                },
                DemandReplyOption {
                    tone: "Technical Update".to_string(),
                    text: tech_text,
                },
                DemandReplyOption {
                    tone: "Clarify".to_string(),
                    text: clarify_text,
                },
            ]
        }
    }
}

/// Builds an `<untrusted_input>`-sandboxed user prompt for `slack_drafter`.
pub fn build_slack_drafter_prompt(
    requester: &str,
    channel_label: Option<&str>,
    preview: &str,
    locale: Locale,
    next_free_hhmm: Option<&str>,
    linked_task_label: Option<&str>,
) -> String {
    let wrapped_requester = wrap_untrusted_input("slack_requester", requester);
    let wrapped_preview = wrap_untrusted_input("slack_message", preview);
    let channel = channel_label.unwrap_or("direct_message");
    let eta = next_free_hhmm.unwrap_or("next_free_slot");
    let task = linked_task_label.unwrap_or("none");

    format!(
        "Active locale: {}\nChannel: {}\nNext free slot: {}\nLinked task: {}\nRequester: {}\nMessage:\n{}\n\nReturn strict JSON: {{\"options\": [{{\"tone\": \"Quick ETA\", \"text\": \"...\"}}, {{\"tone\": \"Technical Update\", \"text\": \"...\"}}, {{\"tone\": \"Clarify\", \"text\": \"...\"}}]}}",
        locale.as_str(),
        channel,
        eta,
        task,
        wrapped_requester,
        wrapped_preview
    )
}

/// Builds an `<untrusted_input>`-sandboxed user prompt for `task_triager`.
pub fn build_task_triager_prompt(tasks: &[DomainTask], locale: Locale) -> String {
    let mut lines = Vec::with_capacity(tasks.len());
    for t in tasks {
        let wrapped_title = wrap_untrusted_input("task_title", &t.title);
        lines.push(format!(
            "- id={} provider={} pipeline={} priority={} due_at={} status={} title={}",
            t.id,
            t.provider.as_str(),
            t.pipeline_status.map(|p| p.as_str()).unwrap_or("none"),
            t.priority.as_deref().unwrap_or("none"),
            t.due_at.as_deref().unwrap_or("none"),
            t.status.as_str(),
            wrapped_title
        ));
    }
    format!(
        "Active locale: {}\nTasks:\n{}\n\nReturn strict JSON: {{\"ranked\": [{{\"task_id\": \"...\", \"rank\": 1, \"reason\": \"...\"}}]}}",
        locale.as_str(),
        lines.join("\n")
    )
}
