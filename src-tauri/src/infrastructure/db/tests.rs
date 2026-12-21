use tempfile::tempdir;

use crate::infrastructure::db::connection::Database;
use crate::infrastructure::db::migrations::{
    backup_path_for_version, current_schema_version, run_migration_slice, MIGRATIONS,
};
use crate::infrastructure::db::repositories::{
    AccountRecord, AccountRepo, AiSkillRecord, AiSkillRepo, CalendarSlotRecord, CalendarSlotRepo,
    HolidayRecord, HolidayRepo, LocalAiSettingsRecord, LocalAiSettingsRepo, OvertimeLogRecord,
    ScheduleBlockRecord, ScheduleBlockRepo, SettingsRepo, TimecardRepo, UiPrefRepo,
    WellnessDailyLogRecord, WorkdaySessionRecord,
};

#[test]
fn applies_all_four_required_pragmas_on_file_database() {
    let dir = tempdir().expect("tempdir");
    let db_path = dir.path().join("cadence.db");
    let db = Database::open(&db_path).expect("open db");
    let conn = db.lock().expect("lock");

    let fk: i64 = conn
        .query_row("PRAGMA foreign_keys", [], |r| r.get(0))
        .expect("fk");
    let jm: String = conn
        .query_row("PRAGMA journal_mode", [], |r| r.get(0))
        .expect("journal_mode");
    let sync: i64 = conn
        .query_row("PRAGMA synchronous", [], |r| r.get(0))
        .expect("synchronous");
    let busy: i64 = conn
        .query_row("PRAGMA busy_timeout", [], |r| r.get(0))
        .expect("busy_timeout");

    assert_eq!(fk, 1);
    assert_eq!(jm.to_lowercase(), "wal");
    assert_eq!(sync, 1); // NORMAL
    assert_eq!(busy, 5000);
}

#[test]
fn creates_pre_migration_backup_when_upgrading_from_v1_to_v2() {
    let dir = tempdir().expect("tempdir");
    let db_path = dir.path().join("cadence.db");
    let conn = Database::open_raw(&db_path).expect("open raw");

    let first = run_migration_slice(&conn, Some(&db_path), &MIGRATIONS[..1]).expect("v1");
    assert_eq!(first, vec![1]);
    assert_eq!(current_schema_version(&conn).expect("ver"), 1);

    let second = run_migration_slice(&conn, Some(&db_path), &MIGRATIONS[..2]).expect("v2");
    assert_eq!(second, vec![2]);
    assert_eq!(current_schema_version(&conn).expect("ver"), 2);

    let bak = backup_path_for_version(&db_path, 1);
    assert!(bak.exists(), "expected backup file at {}", bak.display());
}

#[test]
fn upgrades_from_v2_to_v3_with_backup_and_validates_v020_repos() {
    let dir = tempdir().expect("tempdir");
    let db_path = dir.path().join("cadence.db");
    let conn = Database::open_raw(&db_path).expect("open raw");

    run_migration_slice(&conn, Some(&db_path), &MIGRATIONS[..2]).expect("v2");
    let third = run_migration_slice(&conn, Some(&db_path), MIGRATIONS).expect("v3");
    assert_eq!(third, vec![3]);
    assert_eq!(current_schema_version(&conn).expect("ver"), 3);
    assert!(backup_path_for_version(&db_path, 2).exists());
    drop(conn);

    let db = Database::open(&db_path).expect("reopen");

    // LocalAiSettingsRepo singleton
    let ai_cfg = LocalAiSettingsRepo::new(db.clone());
    let default_ai = ai_cfg.get().expect("default ai cfg");
    assert_eq!(default_ai.provider, "ollama");
    assert!(!default_ai.enabled);
    ai_cfg
        .save(&LocalAiSettingsRecord {
            enabled: true,
            provider: "openai_compatible".into(),
            base_url: "http://127.0.0.1:1234".into(),
            model: "qwen2.5:3b".into(),
            updated_at: "2026-12-21T12:00:00Z".into(),
        })
        .expect("save ai cfg");
    assert!(ai_cfg.get().expect("reload ai cfg").enabled);
    assert!(ai_cfg
        .save(&LocalAiSettingsRecord {
            enabled: false,
            provider: "cloud_invalid".into(),
            base_url: "http://localhost:11434".into(),
            model: "llama3.2:3b".into(),
            updated_at: "2026-12-21T12:00:00Z".into(),
        })
        .is_err());

    // HolidayRepo upsert/filter/delete
    let holidays = HolidayRepo::new(db.clone());
    holidays
        .upsert_many(&[
            HolidayRecord {
                date: "2026-12-25".into(),
                country_code: "BR".into(),
                scope: "national".into(),
                name: "Natal".into(),
                source: "brasilapi".into(),
            },
            HolidayRecord {
                date: "2026-01-25".into(),
                country_code: "BR".into(),
                scope: "municipal".into(),
                name: "Aniversario SP".into(),
                source: "manual".into(),
            },
        ])
        .expect("upsert holidays");
    assert_eq!(holidays.list_for_year(2026, "BR").expect("year").len(), 2);
    assert_eq!(
        holidays
            .list_for_month("2026-12", "BR")
            .expect("month")
            .len(),
        1
    );
    assert_eq!(
        holidays
            .find_for_date("2026-12-25", "BR")
            .expect("find")
            .map(|h| h.name),
        Some("Natal".into())
    );
    assert_eq!(
        holidays
            .delete("2026-01-25", "BR", "municipal")
            .expect("del"),
        1
    );

    // AiSkillRepo CRUD & temperature CHECK constraint
    let skills = AiSkillRepo::new(db.clone());
    skills
        .upsert(&AiSkillRecord {
            id: "rebalancer".into(),
            name: "Rebalancer".into(),
            file_name: "rebalancer.md".into(),
            model_override: None,
            temperature: 0.2,
            system_prompt: "# Goal".into(),
            is_enabled: true,
            updated_at: "2026-12-21T12:00:00Z".into(),
        })
        .expect("skill upsert");
    assert_eq!(skills.list().expect("list").len(), 1);
    assert!(skills
        .upsert(&AiSkillRecord {
            id: "bad".into(),
            name: "Bad".into(),
            file_name: "bad.md".into(),
            model_override: None,
            temperature: 1.5,
            system_prompt: "# Bad".into(),
            is_enabled: true,
            updated_at: "2026-12-21T12:00:00Z".into(),
        })
        .is_err());

    // TimecardRepo atomic replace_timecard_history
    let tc = TimecardRepo::new(db);
    tc.replace_timecard_history(
        &[WorkdaySessionRecord {
            workday_date: "2026-12-10".into(),
            status: "ended".into(),
            clock_in_at: Some("2026-12-10T12:00:00Z".into()),
            lunch_out_at: None,
            lunch_in_at: None,
            clock_out_at: Some("2026-12-10T21:00:00Z".into()),
            target_work_min: 480,
            actual_work_min: 480,
            lunch_delta_min: 0,
            sleep_gap_min: 0,
            balance_min: 0,
        }],
        &[WellnessDailyLogRecord {
            workday_date: "2026-12-10".into(),
            water_cups: 8,
            water_goal: 8,
            stretch_count: 4,
            stretch_goal: 4,
            pomodoros_done: 6,
        }],
        &[OvertimeLogRecord {
            id: "ot-1".into(),
            workday_date: "2026-12-10".into(),
            started_at: "2026-12-10T21:00:00Z".into(),
            ended_at: None,
            minutes_logged: 30,
            reason: Some("release".into()),
        }],
    )
    .expect("replace history");
    assert_eq!(tc.list_sessions_for_month("2026-12").expect("m").len(), 1);
    assert_eq!(tc.list_wellness_for_month("2026-12").expect("w").len(), 1);
    assert_eq!(tc.list_overtime_for_month("2026-12").expect("o").len(), 1);
}

#[test]
fn idempotent_calendar_slot_upsert_preserves_hidden_locally() {
    let db = Database::open_in_memory().expect("mem db");
    let accounts = AccountRepo::new(db.clone());
    let slots = CalendarSlotRepo::new(db);

    accounts
        .upsert(&AccountRecord {
            id: "acc-1".into(),
            provider: "ics".into(),
            label: "Work ICS".into(),
            base_url: Some("https://example.com/cal.ics".into()),
            auth_status: "connected".into(),
            is_enabled: true,
            last_synced_at: None,
        })
        .expect("insert account");

    let original = CalendarSlotRecord {
        id: "slot-1".into(),
        account_id: "acc-1".into(),
        external_id: "uid-42".into(),
        title: "Daily Standup".into(),
        start_at: "2026-12-21T12:00:00Z".into(),
        end_at: "2026-12-21T12:30:00Z".into(),
        status: "busy".into(),
        rsvp_status: "accepted".into(),
        hidden_locally: false,
    };
    slots.upsert(&original).expect("upsert 1");
    slots.set_hidden_locally("slot-1", true).expect("hide");

    let updated = CalendarSlotRecord {
        id: "slot-new-id".into(),
        title: "Daily Standup (Renamed)".into(),
        hidden_locally: false,
        ..original
    };
    slots.upsert(&updated).expect("upsert 2");

    let visible = slots
        .list_for_range("2026-12-21T00:00:00Z", "2026-12-21T23:59:59Z", false)
        .expect("visible");
    assert!(visible.is_empty());

    let all = slots
        .list_for_range("2026-12-21T00:00:00Z", "2026-12-21T23:59:59Z", true)
        .expect("all");
    assert_eq!(all.len(), 1);
    assert_eq!(all[0].title, "Daily Standup (Renamed)");
    assert!(all[0].hidden_locally);
}

#[test]
fn check_constraints_and_foreign_key_cascades_are_enforced() {
    let db = Database::open_in_memory().expect("mem db");
    let settings_repo = SettingsRepo::new(db.clone());
    let mut settings = settings_repo.get().expect("default settings");
    settings.pomodoro_min = 0;
    assert!(settings_repo.save(&settings).is_err());

    settings.pomodoro_min = 25;
    settings.locale = "fr".into();
    assert!(settings_repo.save(&settings).is_err());

    let accounts = AccountRepo::new(db.clone());
    let slots = CalendarSlotRepo::new(db.clone());
    accounts
        .upsert(&AccountRecord {
            id: "acc-del".into(),
            provider: "google_calendar".into(),
            label: "Personal".into(),
            base_url: None,
            auth_status: "connected".into(),
            is_enabled: true,
            last_synced_at: None,
        })
        .expect("insert");

    // end_at <= start_at must fail CHECK
    let bad_slot = CalendarSlotRecord {
        id: "s-bad".into(),
        account_id: "acc-del".into(),
        external_id: "e-bad".into(),
        title: "Invalid".into(),
        start_at: "2026-12-21T14:00:00Z".into(),
        end_at: "2026-12-21T13:00:00Z".into(),
        status: "busy".into(),
        rsvp_status: "none".into(),
        hidden_locally: false,
    };
    assert!(slots.upsert(&bad_slot).is_err());

    let good_slot = CalendarSlotRecord {
        id: "s-good".into(),
        end_at: "2026-12-21T15:00:00Z".into(),
        ..bad_slot
    };
    slots.upsert(&good_slot).expect("insert good");
    accounts.delete("acc-del").expect("delete account");
    let remaining = slots
        .list_for_range("2026-12-21T00:00:00Z", "2026-12-21T23:59:59Z", true)
        .expect("list");
    assert!(remaining.is_empty());

    // Timecard + wellness + schedule + prefs smoke check
    let tc = TimecardRepo::new(db.clone());
    tc.upsert_session(&WorkdaySessionRecord {
        workday_date: "2026-12-21".into(),
        status: "working".into(),
        clock_in_at: Some("2026-12-21T12:00:00Z".into()),
        lunch_out_at: None,
        lunch_in_at: None,
        clock_out_at: None,
        target_work_min: 480,
        actual_work_min: 0,
        lunch_delta_min: 0,
        sleep_gap_min: 0,
        balance_min: -480,
    })
    .expect("session");
    tc.upsert_wellness(&WellnessDailyLogRecord {
        workday_date: "2026-12-21".into(),
        water_cups: 3,
        water_goal: 8,
        stretch_count: 1,
        stretch_goal: 4,
        pomodoros_done: 2,
    })
    .expect("wellness");

    let sched = ScheduleBlockRepo::new(db.clone());
    sched
        .insert(&ScheduleBlockRecord {
            id: "blk-1".into(),
            workday_date: "2026-12-21".into(),
            title: "Focus #1".into(),
            block_type: "pomodoro".into(),
            task_id: None,
            calendar_slot_id: None,
            start_at: "2026-12-21T12:00:00Z".into(),
            end_at: "2026-12-21T12:25:00Z".into(),
            status: "planned".into(),
            source: "deterministic".into(),
        })
        .expect("block");

    let prefs = UiPrefRepo::new(db);
    prefs.set("onboarding_completed", "true").expect("pref set");
    assert_eq!(
        prefs
            .get("onboarding_completed")
            .expect("pref get")
            .as_deref(),
        Some("true")
    );
}
