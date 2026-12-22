import type {
  BlockStatus,
  BlockType,
  HolidayScope,
  HolidaySource,
  Locale,
  LocalAiProviderKind,
  WorkdayCellStatus,
  WorkdayStatus,
} from '../api/cadenceClient';

export interface Translations {
  appName: string;
  alphaBadge: string;
  localeLabel: string;
  header: {
    reports: string;
    settings: string;
    autoDndOn: string;
    autoDndOff: string;
    themeDark: string;
    themeLight: string;
    windDown: string;
    integrations: string;
    miniWidgetShow: string;
    miniWidgetHide: string;
    previewAlerts: string;
    previewToast: string;
    previewCalmBreak: string;
    alertsSuppressedNote: string;
    demandHubShow: string;
    demandHubHide: string;
  };
  timecard: {
    title: string;
    statuses: Record<WorkdayStatus, string>;
    clockIn: string;
    lunchOut: string;
    lunchIn: string;
    clockOut: string;
    reopen: string;
    worked: string;
    target: string;
    lunchDuration: string;
    lunchOverrun: string;
    expectedExit: string;
    balance: string;
    balanceDeficit: string;
    balanceOnTarget: string;
    balanceOvertime: string;
    overtimeAuthorized: string;
    overtimeCapExceeded: string;
    inProgressRemaining: string;
    progressLabel: string;
    workdayMapBtn: string;
    viewingDateBanner: string;
    returnToToday: string;
  };
  health: {
    title: string;
    editGoals: string;
    water: string;
    stretch: string;
    cups: string;
    sessions: string;
    logWater: string;
    logStretch: string;
    waterProgressLabel: string;
    stretchProgressLabel: string;
    pomodorosDone: string;
  };
  connections: {
    title: string;
    manage: string;
    readOnlyBadge: string;
    empty: string;
    connected: string;
    expired: string;
    error: string;
    syncing: string;
    disabled: string;
    reconnect: string;
    localAiLabel: string;
    localAiOnline: string;
    localAiDeterministic: string;
    roadmapSlackDev: string;
    devMessagingLabel: string;
    devMessagingConfigure: string;
    devMessagingConnectedCount: string;
    writeEnabledBadge: string;
    providers: {
      google_calendar: string;
      outlook: string;
      ics: string;
      slack: string;
      gitlab: string;
      github: string;
      clickup: string;
    };
  };
  timer: {
    idle: string;
    running: string;
    paused: string;
    noActiveBlock: string;
    start: string;
    pause: string;
    resume: string;
    complete: string;
    snooze5: string;
    snooze10: string;
    skip: string;
    upNext: string;
    upNextEmpty: string;
  };
  timeline: {
    title: string;
    workdaySummary: string;
    sync: string;
    syncing: string;
    newEvent: string;
    aiRebalance: string;
    aiRebalancing: string;
    aiOnlineBadge: string;
    deterministicModeBadge: string;
    rebalanceSourceAi: string;
    rebalanceSourceDeterministic: string;
    nowBadge: string;
    prevDay: string;
    nextDay: string;
    todayBtn: string;
    selectDate: string;
    workdayMapBtn: string;
    holidayBannerTitle: string;
    holidayBannerBody: string;
    filters: {
      all: string;
      focus: string;
      wellness: string;
      meetings: string;
      triage: string;
    };
    emptyFiltered: string;
    hideLocally: string;
    unhideLocally: string;
    rsvpGoing: string;
    rsvpDeclineNotify: string;
    rsvpAcceptedTag: string;
    rsvpDeclinedTag: string;
    rsvpWriteDisabledHint: string;
    hiddenMeetingsTitle: string;
    hiddenLocallyTag: string;
    localTag: string;
    blockTypes: Record<BlockType, string>;
    blockStatuses: Record<BlockStatus, string>;
  };
  miniWidget: {
    label: string;
    upNext: string;
    pause: string;
    resume: string;
    snooze5: string;
    complete: string;
    hiddenByDnd: string;
  };
  onboarding: {
    title: string;
    description: string;
    startLabel: string;
    endLabel: string;
    lunchLabel: string;
    hint: string;
    cta: string;
  };
  settings: {
    title: string;
    description: string;
    tabs: {
      workday: string;
      wellness: string;
      holidays: string;
      desktop: string;
      backup: string;
    };
    startTime: string;
    endTime: string;
    workdays: string;
    maxOvertime: string;
    pomodoroMin: string;
    shortBreakMin: string;
    longBreakMin: string;
    cyclesBeforeLong: string;
    waterGoal: string;
    waterCupMl: string;
    stretchGoal: string;
    stretchInterval: string;
    bundleMicroBreaks: string;
    coffeeEnabled: string;
    coffeeTime: string;
    lunchTime: string;
    lunchDuration: string;
    lunchTolerance: string;
    snackEnabled: string;
    snackTime: string;
    locale: string;
    countryCode: string;
    countryHint: string;
    theme: string;
    themeOptions: {
      system: string;
      dark: string;
      light: string;
    };
    autoDndMeetings: string;
    autoOrchestrateWorkday: string;
    tier3Overlay: string;
    widgetFadeIdle: string;
    alertPreviewSection: string;
    save: string;
    cancel: string;
    holidays: {
      subtitle: string;
      countryBadgeLabel: string;
      independentNote: string;
      syncBtn: string;
      syncing: string;
      empty: string;
      addTitle: string;
      dateLabel: string;
      nameLabel: string;
      namePlaceholder: string;
      scopeLabel: string;
      scopes: Record<HolidayScope, string>;
      sources: Record<HolidaySource, string>;
      addBtn: string;
      deleteBtn: string;
      syncedMsg: string;
      addedMsg: string;
      deletedMsg: string;
      errorMsg: string;
      nameRequired: string;
    };
    backup: {
      securityBanner: string;
      exportTitle: string;
      exportHint: string;
      exportFull: string;
      exportSettings: string;
      exportTimecard: string;
      exportSuccess: string;
      exportError: string;
      importTitle: string;
      importModeLabel: string;
      importMerge: string;
      importReplace: string;
      chooseFile: string;
      importSuccess: string;
      importWarnings: string;
      importError: string;
      invalidJson: string;
      forbiddenSecret: string;
      incompatibleSchema: string;
      noSections: string;
      sectionsLabel: string;
    };
  };
  newEvent: {
    title: string;
    description: string;
    eventTitle: string;
    eventTitlePlaceholder: string;
    startTime: string;
    durationMin: string;
    blockType: string;
    create: string;
    cancel: string;
    localOnlyNotice: string;
    destination: string;
    destinationLocal: string;
    externalWriteNotice: string;
  };
  integrations: {
    title: string;
    description: string;
    tabs: {
      calendars: string;
      dev: string;
      ai: string;
    };
    externalWritesLabel: string;
    externalWritesHint: string;
    dev: {
      securityNote: string;
      connectedTitle: string;
      empty: string;
      connectTitle: string;
      providerLabel: string;
      labelLabel: string;
      baseUrlLabel: string;
      baseUrlPlaceholder: string;
      tokenLabel: string;
      tokenPlaceholder: string;
      connectBtn: string;
      connectedMsg: string;
      errorMsg: string;
    };
    securityNote: string;
    connectedTitle: string;
    connectIcsTitle: string;
    connectOAuthTitle: string;
    provider: string;
    accountLabel: string;
    icsUrl: string;
    clientId: string;
    clientIdHint: string;
    connectIcsBtn: string;
    connectOAuthBtn: string;
    syncAll: string;
    disconnect: string;
    reconnect: string;
    close: string;
    invalidUrl: string;
    localAi: {
      sectionTitle: string;
      enabledLabel: string;
      providerLabel: string;
      providers: Record<LocalAiProviderKind, string>;
      endpointLabel: string;
      endpointHint: string;
      modelLabel: string;
      saveBtn: string;
      testBtn: string;
      testing: string;
      onlineStatus: string;
      deterministicStatus: string;
      savedMsg: string;
      errorMsg: string;
      skillsTitle: string;
      searchPlaceholder: string;
      newSkillBtn: string;
      skillNameLabel: string;
      fileNameLabel: string;
      temperatureLabel: string;
      systemPromptLabel: string;
      saveSkillBtn: string;
      deleteSkillBtn: string;
      savedSkillMsg: string;
      deletedSkillMsg: string;
      emptySkills: string;
      selectSkillHint: string;
      builtInBadge: string;
      customBadge: string;
      nameRequired: string;
    };
  };
  reports: {
    title: string;
    description: string;
    badge: string;
    tabs: {
      daily: string;
      monthly: string;
    };
    selectDate: string;
    selectMonth: string;
    emptyTitle: string;
    emptyBody: string;
    clockRange: string;
    workedTarget: string;
    balance: string;
    onTarget: string;
    overtime: string;
    deficit: string;
    lunchDuration: string;
    lunchAllowance: string;
    lunchOverrun: string;
    wellnessAdherence: string;
    pomodoros: string;
    totalWorked: string;
    hourBank: string;
    avgWellness: string;
    perDay: string;
    trackedSummary: string;
    holidaysLabel: string;
    timeDistribution: string;
    categories: {
      focus: string;
      meeting: string;
      triage: string;
      wellness: string;
    };
    activityCols: {
      time: string;
      activity: string;
      category: string;
      status: string;
    };
    timesheetCols: {
      date: string;
      clockRange: string;
      lunch: string;
      worked: string;
      balance: string;
      pomos: string;
      wellness: string;
    };
    holidayRowPrefix: string;
    holidayZeroTarget: string;
    liveTag: string;
    exportCsv: string;
    copyMarkdown: string;
    csvExported: string;
    mdCopied: string;
    mdFallback: string;
    exportError: string;
    close: string;
  };
  windDown: {
    title: string;
    description: string;
    workedVsTarget: string;
    lunchDelta: string;
    balance: string;
    pomodoros: string;
    water: string;
    stretch: string;
    overtimeLogged: string;
    authorizeTitle: string;
    minutes: string;
    reason: string;
    reasonPlaceholder: string;
    authorizeBtn: string;
    close: string;
  };
  sleepGap: {
    title: string;
    description: string;
    durationLabel: string;
    lunchOrBreak: string;
    offlineWork: string;
  };
  alerts: {
    toastTitle: string;
    toastBody: string;
    done: string;
    snooze5: string;
    skip: string;
    dismiss: string;
    calmBreakTitle: string;
    calmBreakBody: string;
    startBreak: string;
    delay15: string;
  };
  demandHub: {
    title: string;
    collapsePanel: string;
    expandPanel: string;
    tabs: {
      slack: string;
      tasks: string;
    };
    slack: {
      sync: string;
      syncing: string;
      searchPlaceholder: string;
      emptyTitle: string;
      emptyBody: string;
      urgentBadge: string;
      replyBtn: string;
      closeDrawer: string;
      drafting: string;
      aiOptionsTitle: string;
      sourceAi: string;
      sourceDeterministic: string;
      replyPlaceholder: string;
      sendToSlack: string;
      sending: string;
      copy: string;
      copied: string;
      markDone: string;
      defer: string;
      sentNotice: string;
      hitlNotice: string;
    };
    tasks: {
      sync: string;
      syncing: string;
      searchPlaceholder: string;
      filters: {
        all: string;
        gitlab: string;
        github: string;
        clickup: string;
        failedCi: string;
      };
      autoMap: string;
      autoMapping: string;
      aiRank: string;
      aiRanking: string;
      rankBadge: string;
      pipeline: {
        passing: string;
        failed: string;
        running: string;
        pending: string;
      };
      correlatedWith: string;
      linkClickUp: string;
      unlink: string;
      bindToPomodoro: string;
      boundNotice: string;
      noPomodoroBlock: string;
      emptyTitle: string;
      emptyBody: string;
      openExternal: string;
    };
  };
  adjustTimecard: {
    button: string;
    title: string;
    description: string;
    dateLabel: string;
    clockIn: string;
    lunchOut: string;
    lunchIn: string;
    clockOut: string;
    reasonLabel: string;
    reasonPlaceholder: string;
    adjustedBadge: string;
    save: string;
    cancel: string;
    validationError: string;
  };
  timeOff: {
    sectionTitle: string;
    subtitle: string;
    kindLabel: string;
    vacation: string;
    dayOff: string;
    startDate: string;
    endDate: string;
    labelLabel: string;
    labelPlaceholder: string;
    addBtn: string;
    deleteBtn: string;
    empty: string;
    addedMsg: string;
    deletedMsg: string;
    errorMsg: string;
  };
  updates: {
    sectionTitle: string;
    available: string;
    downloadRelease: string;
    checkForUpdates: string;
    checking: string;
    upToDate: string;
    unavailable: string;
    dismiss: string;
  };
  workdayMap: {
    title: string;
    description: string;
    journeyStartDate: string;
    prevMonth: string;
    nextMonth: string;
    workedDays: string;
    missingPunches: string;
    timeOffDays: string;
    monthBalance: string;
    viewDay: string;
    adjustPunches: string;
    weekdays: [string, string, string, string, string, string, string];
    statuses: Record<WorkdayCellStatus, string>;
  };
  common: {
    loading: string;
    errorTitle: string;
    retry: string;
    close: string;
    minutesShort: string;
  };
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  en: {
    appName: 'Cadence',
    alphaBadge: 'BETA',
    localeLabel: 'Language',
    header: {
      reports: 'Reports',
      settings: 'Settings',
      autoDndOn: 'DND: ON',
      autoDndOff: 'DND: OFF',
      themeDark: 'Dark',
      themeLight: 'Light',
      windDown: 'Wind-Down',
      integrations: 'Integrations',
      miniWidgetShow: 'Mini-Widget',
      miniWidgetHide: 'Hide Widget',
      previewAlerts: 'Preview Alerts',
      previewToast: 'Test Tier 2 Toast',
      previewCalmBreak: 'Test Tier 3 Calm Break',
      alertsSuppressedNote: 'Suppressed while DND is active',
      demandHubShow: 'Demand Hub',
      demandHubHide: 'Hide Hub',
    },
    timecard: {
      title: 'Workday Timecard',
      statuses: {
        not_started: 'Not Started',
        working: 'Working',
        lunch: 'On Lunch',
        ended: 'Ended',
      },
      clockIn: 'Clock-In',
      lunchOut: 'Lunch Out',
      lunchIn: 'Lunch In',
      clockOut: 'Clock-Out',
      reopen: 'Reopen',
      worked: 'Worked',
      target: 'Target',
      lunchDuration: 'Lunch',
      lunchOverrun: 'over',
      expectedExit: 'Expected Exit',
      balance: 'Hour Balance',
      balanceDeficit: 'Deficit',
      balanceOnTarget: 'On Target',
      balanceOvertime: 'Overtime',
      overtimeAuthorized: 'Authorized OT',
      overtimeCapExceeded: 'Cap exceeded',
      inProgressRemaining: 'In progress · {remaining} remaining',
      progressLabel: 'Workday progress',
      workdayMapBtn: 'Workday Map',
      viewingDateBanner: 'Viewing {date}',
      returnToToday: 'Return to Today',
    },
    health: {
      title: "Today's Health",
      editGoals: 'Edit Goals',
      water: 'Water',
      stretch: 'Stretch',
      cups: 'cups',
      sessions: 'breaks',
      logWater: '+1 Water',
      logStretch: '+1 Stretch',
      waterProgressLabel: 'Daily water intake progress',
      stretchProgressLabel: 'Daily stretch break progress',
      pomodorosDone: 'Pomodoros completed',
    },
    connections: {
      title: 'Connections',
      manage: 'Manage',
      readOnlyBadge: 'Read-only',
      empty: 'No calendars connected yet. Add an ICS feed or OAuth account.',
      connected: 'Connected',
      expired: 'Expired',
      error: 'Error',
      syncing: 'Syncing…',
      disabled: 'Disabled',
      reconnect: 'Reconnect',
      localAiLabel: 'Local AI',
      localAiOnline: 'Online',
      localAiDeterministic: 'Deterministic Mode',
      roadmapSlackDev: 'Slack FIFO & Dev Tasks · v0.3.0',
      devMessagingLabel: 'Dev & Messaging',
      devMessagingConfigure: 'Configure',
      devMessagingConnectedCount: 'connected',
      writeEnabledBadge: 'Read/Write',
      providers: {
        google_calendar: 'Google Calendar',
        outlook: 'Outlook',
        ics: 'ICS Feed',
        slack: 'Slack',
        gitlab: 'GitLab',
        github: 'GitHub',
        clickup: 'ClickUp',
      },
    },
    timer: {
      idle: 'Ready',
      running: 'Running',
      paused: 'Paused',
      noActiveBlock: 'No active block',
      start: 'Start',
      pause: 'Pause',
      resume: 'Resume',
      complete: 'Complete',
      snooze5: '+5m',
      snooze10: '+10m',
      skip: 'Skip',
      upNext: 'Up Next',
      upNextEmpty: 'No more planned blocks today.',
    },
    timeline: {
      title: 'Daily Timeline',
      workdaySummary: 'Workday',
      sync: 'Sync',
      syncing: 'Syncing…',
      newEvent: '+ New Event',
      aiRebalance: 'AI Rebalance',
      aiRebalancing: 'Rebalancing…',
      aiOnlineBadge: 'Local AI Online',
      deterministicModeBadge: 'Deterministic Mode',
      rebalanceSourceAi: 'Local AI',
      rebalanceSourceDeterministic: 'Deterministic Fallback',
      nowBadge: 'NOW',
      prevDay: 'Previous Day',
      nextDay: 'Next Day',
      todayBtn: 'Today',
      selectDate: 'Select date',
      workdayMapBtn: 'Workday Map',
      holidayBannerTitle: 'Public Holiday',
      holidayBannerBody:
        'Workday and break alerts are automatically suppressed today.',
      filters: {
        all: 'All',
        focus: 'Focus',
        wellness: 'Wellness',
        meetings: 'Meetings',
        triage: 'Triage',
      },
      emptyFiltered: 'No timeline blocks match this filter.',
      hideLocally: 'Hide',
      unhideLocally: 'Unhide',
      rsvpGoing: 'Going ✓',
      rsvpDeclineNotify: 'Decline & Notify',
      rsvpAcceptedTag: 'Going',
      rsvpDeclinedTag: 'Declined',
      rsvpWriteDisabledHint: 'Enable opt-in External Writes in Integrations to notify organizer.',
      hiddenMeetingsTitle: 'Locally hidden meetings',
      hiddenLocallyTag: 'Hidden locally',
      localTag: 'Local',
      blockTypes: {
        pomodoro: 'Focus',
        short_break: 'Short Break',
        long_break: 'Long Break',
        water: 'Water',
        lunch: 'Lunch',
        coffee: 'Coffee',
        snack: 'Snack',
        stretch: 'Stretch',
        triage: 'Triage',
        meeting: 'Meeting',
      },
      blockStatuses: {
        planned: 'Planned',
        active: 'Active',
        completed: 'Completed',
        skipped: 'Skipped',
        snoozed: 'Snoozed',
      },
    },
    miniWidget: {
      label: 'Floating mini-widget timer',
      upNext: 'Up Next',
      pause: 'Pause timer',
      resume: 'Resume timer',
      snooze5: 'Snooze 5 minutes',
      complete: 'Complete block',
      hiddenByDnd: 'Hidden during Auto-DND',
    },
    onboarding: {
      title: 'Welcome to Cadence',
      description:
        'Configure your workday anchors in under a minute. Calendars and integrations are optional and can be connected later.',
      startLabel: 'Workday Start',
      endLabel: 'Workday End',
      lunchLabel: 'Lunch Anchor',
      hint: 'Everything runs locally in SQLite. Zero accounts or cloud keys required.',
      cta: 'Start Healthy Workday',
    },
    settings: {
      title: 'Preferences',
      description: 'Tune your workday schedule, wellness targets, holidays, and local backups.',
      tabs: {
        workday: 'Workday & Pomodoro',
        wellness: 'Wellness & Breaks',
        holidays: 'Holidays',
        desktop: 'Desktop & Shortcuts',
        backup: 'Backup & Data',
      },
      startTime: 'Start time',
      endTime: 'End time',
      workdays: 'Active workdays (1=Mon … 7=Sun)',
      maxOvertime: 'Max overtime cap (min)',
      pomodoroMin: 'Pomodoro (min)',
      shortBreakMin: 'Short break (min)',
      longBreakMin: 'Long break (min)',
      cyclesBeforeLong: 'Cycles before long break',
      waterGoal: 'Water goal (cups)',
      waterCupMl: 'Cup size (ml)',
      stretchGoal: 'Stretch goal (count)',
      stretchInterval: 'Stretch interval (min)',
      bundleMicroBreaks: 'Bundle water & stretch with Pomodoro breaks',
      coffeeEnabled: 'Enable morning coffee anchor',
      coffeeTime: 'Coffee time',
      lunchTime: 'Lunch anchor time',
      lunchDuration: 'Lunch duration (min)',
      lunchTolerance: 'Lunch shift tolerance (min)',
      snackEnabled: 'Enable afternoon snack anchor',
      snackTime: 'Snack time',
      locale: 'Interface language (locale)',
      countryCode: 'Holiday country code',
      countryHint: 'Independent from UI language. Used for BrasilAPI / Nager.Date holiday sync.',
      theme: 'Theme',
      themeOptions: {
        system: 'System',
        dark: 'Dark',
        light: 'Light',
      },
      autoDndMeetings: 'Auto-DND during busy calendar meetings',
      autoOrchestrateWorkday: 'Auto-orchestrate workday on punch',
      tier3Overlay: 'Enable Tier 3 Calm Break Card overlay',
      widgetFadeIdle: 'Fade mini-widget when idle (65% opacity)',
      alertPreviewSection: 'Alert Preview',
      save: 'Save Preferences',
      cancel: 'Cancel',
      holidays: {
        subtitle: 'Cached offline in SQLite. Workday and break alerts are suppressed on holidays.',
        countryBadgeLabel: 'Country',
        independentNote: 'Independent from UI language.',
        syncBtn: 'Sync BrasilAPI / Nager.Date',
        syncing: 'Syncing…',
        empty: 'No holidays cached for this year yet.',
        addTitle: 'Add Custom / Municipal Holiday',
        dateLabel: 'Holiday Date',
        nameLabel: 'Holiday Name',
        namePlaceholder: 'e.g. City Anniversary',
        scopeLabel: 'Scope',
        scopes: {
          national: 'National',
          state: 'State',
          municipal: 'Municipal',
          custom: 'Custom',
        },
        sources: {
          brasilapi: 'BrasilAPI',
          nager_date: 'Nager.Date',
          manual: 'Manual',
        },
        addBtn: 'Add Holiday',
        deleteBtn: 'Delete',
        syncedMsg: 'Holidays synced successfully.',
        addedMsg: 'Custom holiday added.',
        deletedMsg: 'Holiday removed.',
        errorMsg: 'Unable to update holidays.',
        nameRequired: 'Enter a holiday name.',
      },
      backup: {
        securityBanner:
          'Sanitized local backup: OAuth tokens and PATs live exclusively in your OS Keychain and are never exported.',
        exportTitle: 'Export Versioned JSON Bundle (schema v1.0)',
        exportHint: 'Covers workday settings, custom holidays, AI skills, and timecard logs.',
        exportFull: 'Full Backup',
        exportSettings: 'Settings & Skills',
        exportTimecard: 'Timecard Only',
        exportSuccess: 'Exported backup file:',
        exportError: 'Unable to export backup.',
        importTitle: 'Import Backup (.json)',
        importModeLabel: 'Import Mode',
        importMerge: 'Merge (safe)',
        importReplace: 'Replace',
        chooseFile: 'Import JSON file',
        importSuccess: 'Backup imported successfully.',
        importWarnings: 'Warnings:',
        importError: 'Backup rejected:',
        invalidJson: 'Invalid JSON backup file.',
        forbiddenSecret: 'Backup rejected: contains forbidden secret or token field.',
        incompatibleSchema: 'Incompatible backup schema version (expected "1.0").',
        noSections: 'Backup contains no recognized Cadence sections.',
        sectionsLabel: 'Restored sections:',
      },
    },
    newEvent: {
      title: 'New Local Event',
      description: 'Add a focus block, meeting, or wellness anchor directly to your local schedule.',
      eventTitle: 'Title',
      eventTitlePlaceholder: 'e.g. Deep work — API architecture',
      startTime: 'Start time',
      durationMin: 'Duration (minutes)',
      blockType: 'Block type',
      create: 'Add Event',
      cancel: 'Cancel',
      localOnlyNotice:
        'Stored locally in Cadence SQLite. External calendar writes arrive in v0.3.0.',
      destination: 'Destination',
      destinationLocal: 'Local Only (Cadence SQLite)',
      externalWriteNotice:
        'Will create this event directly in your connected external calendar (opt-in write scope active).',
    },
    integrations: {
      title: 'Calendar Integrations',
      description:
        'Connect read-only calendars and configure optional Local AI & Skills. External writes arrive in v0.3.0.',
      tabs: {
        calendars: 'Calendars',
        dev: 'Dev & Messaging',
        ai: 'Local AI & Skills',
      },
      externalWritesLabel: 'External Writes',
      externalWritesHint: 'Opt-in write scope for external event creation & RSVP notifications.',
      dev: {
        securityNote:
          'Personal Access Tokens (PATs) are stored exclusively in your OS Keychain — never in SQLite, logs, or exported backups.',
        connectedTitle: 'Connected Dev & Messaging Accounts',
        empty: 'No Dev or Messaging accounts connected yet.',
        connectTitle: 'Connect PAT Account (Slack / GitLab / GitHub / ClickUp)',
        providerLabel: 'Provider',
        labelLabel: 'Account label',
        baseUrlLabel: 'Base URL (optional)',
        baseUrlPlaceholder: 'e.g. https://gitlab.company.com',
        tokenLabel: 'Personal Access Token (PAT)',
        tokenPlaceholder: 'Paste token (stored in OS Keychain)',
        connectBtn: 'Connect Account',
        connectedMsg: 'Account connected and token stored in OS Keychain.',
        errorMsg: 'Unable to connect account:',
      },
      securityNote:
        'OAuth tokens are stored exclusively in your OS Keychain — never in SQLite, logs, or backups. PKCE flows embed zero client secrets.',
      connectedTitle: 'Connected Accounts',
      connectIcsTitle: 'Connect ICS Feed URL',
      connectOAuthTitle: 'Connect OAuth 2.0 PKCE (Read-Only)',
      provider: 'Provider',
      accountLabel: 'Account label',
      icsUrl: 'ICS feed URL',
      clientId: 'User-supplied OAuth Client ID',
      clientIdHint: 'Public PKCE desktop Client ID. Zero client_secret is used or stored.',
      connectIcsBtn: 'Connect ICS',
      connectOAuthBtn: 'Start PKCE Connect',
      syncAll: 'Sync All',
      disconnect: 'Disconnect',
      reconnect: 'Reconnect',
      close: 'Close',
      invalidUrl: 'Enter a valid http:// or https:// URL.',
      localAi: {
        sectionTitle: 'Local LLM Adapter (Loopback Only)',
        enabledLabel: 'Enable Local AI assistance',
        providerLabel: 'Provider',
        providers: {
          ollama: 'Ollama',
          openai_compatible: 'OpenAI-compatible',
        },
        endpointLabel: 'Loopback Endpoint',
        endpointHint: 'Must use localhost, 127.0.0.1, or ::1. Falls back deterministically after 3s.',
        modelLabel: 'Model',
        saveBtn: 'Save Config',
        testBtn: 'Test Connection',
        testing: 'Testing…',
        onlineStatus: 'Online',
        deterministicStatus: 'Deterministic Mode',
        savedMsg: 'Local AI configuration saved.',
        errorMsg: 'Local AI error:',
        skillsTitle: 'Agent Skills (~/.cadence/skills/)',
        searchPlaceholder: 'Search skills…',
        newSkillBtn: '+ New Skill',
        skillNameLabel: 'Skill Name',
        fileNameLabel: 'File Name',
        temperatureLabel: 'Temperature',
        systemPromptLabel: 'System Prompt (Markdown)',
        saveSkillBtn: 'Save Skill',
        deleteSkillBtn: 'Delete Skill',
        savedSkillMsg: 'Skill saved.',
        deletedSkillMsg: 'Skill deleted.',
        emptySkills: 'No skills match your search.',
        selectSkillHint: 'Select a skill to edit or create a new one.',
        builtInBadge: 'Built-in',
        customBadge: 'Custom',
        nameRequired: 'Skill name and file name are required.',
      },
    },
    reports: {
      title: 'Activity & Hours Reports',
      description: 'Local SQLite analytics for daily and monthly focus, balance, and wellness.',
      badge: 'Local SQLite Analytics',
      tabs: {
        daily: 'Daily Report',
        monthly: 'Monthly Report',
      },
      selectDate: 'Select Day',
      selectMonth: 'Select Month',
      emptyTitle: 'No activity recorded yet',
      emptyBody:
        'Start your workday or complete a focus block on this date to populate daily KPIs and timelines.',
      clockRange: 'Clock-In → Out',
      workedTarget: 'Worked / Target',
      balance: 'Balance',
      onTarget: 'On Target',
      overtime: 'Overtime',
      deficit: 'Deficit',
      lunchDuration: 'Lunch Duration',
      lunchAllowance: 'Allowance',
      lunchOverrun: 'over',
      wellnessAdherence: 'Wellness Adherence',
      pomodoros: 'Pomodoros',
      totalWorked: 'Total Worked',
      hourBank: 'Hour Bank',
      avgWellness: 'Avg Wellness',
      perDay: '/ day',
      trackedSummary: 'tracked',
      holidaysLabel: 'holidays',
      timeDistribution: 'Time Distribution',
      categories: {
        focus: 'Focus',
        meeting: 'Meetings',
        triage: 'Triage',
        wellness: 'Wellness',
      },
      activityCols: {
        time: 'Time',
        activity: 'Activity',
        category: 'Category',
        status: 'Status',
      },
      timesheetCols: {
        date: 'Date',
        clockRange: 'Clock Range',
        lunch: 'Lunch',
        worked: 'Worked',
        balance: 'Balance',
        pomos: 'Pomos',
        wellness: 'Wellness',
      },
      holidayRowPrefix: 'Holiday',
      holidayZeroTarget: '0m target',
      liveTag: 'LIVE',
      exportCsv: 'Export CSV',
      copyMarkdown: 'Copy Markdown',
      csvExported: 'CSV exported:',
      mdCopied: 'Markdown report copied to clipboard.',
      mdFallback: 'Clipboard unavailable in this context. Use Export CSV instead.',
      exportError: 'Unable to export report.',
      close: 'Close',
    },
    windDown: {
      title: 'End-of-Day Wind-Down',
      description: 'A 30-second recap of your focus, wellness, and timecard balance.',
      workedVsTarget: 'Worked vs Target',
      lunchDelta: 'Lunch Delta',
      balance: 'Daily Balance',
      pomodoros: 'Pomodoros Done',
      water: 'Water',
      stretch: 'Stretch',
      overtimeLogged: 'Overtime Logged',
      authorizeTitle: 'Authorize Capped Overtime',
      minutes: 'Minutes',
      reason: 'Reason (optional)',
      reasonPlaceholder: 'e.g. Finishing release checklist',
      authorizeBtn: 'Authorize Overtime',
      close: 'Close',
    },
    sleepGap: {
      title: 'Away Time Detected',
      description:
        'Your system resumed after an idle gap. How should Cadence classify this time so your timecard stays accurate?',
      durationLabel: 'Detected gap',
      lunchOrBreak: 'Lunch / Break',
      offlineWork: 'Offline Work',
    },
    alerts: {
      toastTitle: 'Water + Stretch Check-In',
      toastBody: 'Pomodoro cycle complete. Drink 250ml of water and stretch for 2 minutes.',
      done: 'Done',
      snooze5: 'Snooze +5m',
      skip: 'Skip',
      dismiss: 'Dismiss',
      calmBreakTitle: 'Calm Break Time',
      calmBreakBody:
        'Step away from your screen briefly. Hydrate, relax your shoulders, and breathe.',
      startBreak: 'Start Break',
      delay15: 'Delay 15m',
    },
    demandHub: {
      title: 'Demand Hub & Tasks',
      collapsePanel: 'Collapse right panel',
      expandPanel: 'Expand right panel',
      tabs: {
        slack: 'Slack FIFO',
        tasks: 'Tasks',
      },
      slack: {
        sync: 'Sync',
        syncing: 'Syncing…',
        searchPlaceholder: 'Search Slack demands…',
        emptyTitle: 'Queue is clear',
        emptyBody: 'All Slack demands have been handled. Enjoy your focus block!',
        urgentBadge: 'Urgent',
        replyBtn: 'Reply / AI Options',
        closeDrawer: 'Close',
        drafting: 'Drafting AI options…',
        aiOptionsTitle: 'AI Reply Options',
        sourceAi: 'Local AI',
        sourceDeterministic: 'Deterministic',
        replyPlaceholder: 'Edit reply before sending to Slack…',
        sendToSlack: 'Send to Slack',
        sending: 'Sending…',
        copy: 'Copy',
        copied: 'Copied!',
        markDone: 'Mark Done',
        defer: 'Defer',
        sentNotice: 'Reply sent to Slack and item marked done.',
        hitlNotice: 'Human-in-the-Loop: replies are never auto-sent.',
      },
      tasks: {
        sync: 'Sync',
        syncing: 'Syncing…',
        searchPlaceholder: 'Search GitLab, GitHub, ClickUp…',
        filters: {
          all: 'All',
          gitlab: 'GitLab',
          github: 'GitHub',
          clickup: 'ClickUp',
          failedCi: 'Failed CI',
        },
        autoMap: 'Auto-Map',
        autoMapping: 'Mapping…',
        aiRank: 'AI Rank',
        aiRanking: 'Ranking…',
        rankBadge: 'Rank',
        pipeline: {
          passing: 'Passing',
          failed: 'Failed',
          running: 'Running',
          pending: 'Pending',
        },
        correlatedWith: 'Linked',
        linkClickUp: 'Link ClickUp…',
        unlink: 'Unlink',
        bindToPomodoro: 'Bind to Pomodoro',
        boundNotice: 'Task bound to Pomodoro block.',
        noPomodoroBlock: 'No planned Pomodoro block available today.',
        emptyTitle: 'No matching tasks',
        emptyBody: 'Try another filter or sync your connected dev accounts.',
        openExternal: 'Open in browser',
      },
    },
    adjustTimecard: {
      button: 'Adjust',
      title: 'Adjust Punches',
      description: 'Manually correct or retroactively record workday punches.',
      dateLabel: 'Workday Date',
      clockIn: 'Clock In',
      lunchOut: 'Lunch Out',
      lunchIn: 'Lunch In',
      clockOut: 'Clock Out',
      reasonLabel: 'Reason (optional)',
      reasonPlaceholder: 'e.g. Forgot to clock in after morning standup',
      adjustedBadge: 'Adjusted',
      save: 'Save Adjustment',
      cancel: 'Cancel',
      validationError: 'Unable to save adjustment. Check dates and chronological order.',
    },
    timeOff: {
      sectionTitle: 'Time Off (Vacation & Day Off)',
      subtitle: '0m target & alerts suppressed on scheduled vacation and day-off dates.',
      kindLabel: 'Kind',
      vacation: 'Vacation',
      dayOff: 'Day Off',
      startDate: 'Start Date',
      endDate: 'End Date',
      labelLabel: 'Label',
      labelPlaceholder: 'e.g. Summer Vacation',
      addBtn: 'Add Time Off',
      deleteBtn: 'Delete',
      empty: 'No vacation or day-off entries scheduled.',
      addedMsg: 'Time off saved.',
      deletedMsg: 'Time off removed.',
      errorMsg: 'Unable to update time off.',
    },
    updates: {
      sectionTitle: 'Application Updates',
      available: 'Update available',
      downloadRelease: 'Download Release',
      checkForUpdates: 'Check for updates',
      checking: 'Checking…',
      upToDate: 'You are up to date',
      unavailable: 'Update check unavailable',
      dismiss: 'Dismiss',
    },
    workdayMap: {
      title: 'Workday Map',
      description: 'Monthly overview of worked days, hour balance, time off, and missing punches.',
      journeyStartDate: 'Journey Start Date',
      prevMonth: 'Previous Month',
      nextMonth: 'Next Month',
      workedDays: 'Worked',
      missingPunches: 'Missing',
      timeOffDays: 'Time Off',
      monthBalance: 'Balance',
      viewDay: 'View Day',
      adjustPunches: 'Adjust Punches',
      weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      statuses: {
        on_target: 'On Target',
        overtime: 'Overtime',
        deficit: 'Deficit',
        in_progress: 'In Progress',
        missing_punch: 'Missing Punch',
        pre_tracking: 'Pre-tracking',
        holiday: 'Holiday',
        vacation: 'Vacation',
        day_off: 'Day Off',
        weekend: 'Weekend',
        future: 'Scheduled',
      },
    },
    common: {
      loading: 'Loading Cadence…',
      errorTitle: 'Unable to load Cadence state',
      retry: 'Retry',
      close: 'Close',
      minutesShort: 'm',
    },
  },
  'pt-BR': {
    appName: 'Cadence',
    alphaBadge: 'BETA',
    localeLabel: 'Idioma',
    header: {
      reports: 'Relatórios',
      settings: 'Configurações',
      autoDndOn: 'DND: ON',
      autoDndOff: 'DND: OFF',
      themeDark: 'Escuro',
      themeLight: 'Claro',
      windDown: 'Encerrar Dia',
      integrations: 'Integrações',
      miniWidgetShow: 'Mini-Widget',
      miniWidgetHide: 'Ocultar Widget',
      previewAlerts: 'Testar Alertas',
      previewToast: 'Testar Toast Nível 2',
      previewCalmBreak: 'Testar Pausa Calma Nível 3',
      alertsSuppressedNote: 'Suprimidos enquanto o DND está ativo',
      demandHubShow: 'Demandas',
      demandHubHide: 'Ocultar Hub',
    },
    timecard: {
      title: 'Ponto do Dia',
      statuses: {
        not_started: 'Não Iniciado',
        working: 'Trabalhando',
        lunch: 'Em Almoço',
        ended: 'Encerrado',
      },
      clockIn: 'Entrada',
      lunchOut: 'Saída Almoço',
      lunchIn: 'Retorno Almoço',
      clockOut: 'Saída',
      reopen: 'Reabrir',
      worked: 'Trabalhado',
      target: 'Meta',
      lunchDuration: 'Almoço',
      lunchOverrun: 'excedente',
      expectedExit: 'Saída Prevista',
      balance: 'Saldo de Horas',
      balanceDeficit: 'Déficit',
      balanceOnTarget: 'Na Meta',
      balanceOvertime: 'Hora Extra',
      overtimeAuthorized: 'Extra autorizada',
      overtimeCapExceeded: 'Limite excedido',
      inProgressRemaining: 'Em andamento · faltam {remaining}',
      progressLabel: 'Progresso da jornada',
      workdayMapBtn: 'Mapa da Jornada',
      viewingDateBanner: 'Visualizando {date}',
      returnToToday: 'Voltar para Hoje',
    },
    health: {
      title: 'Saúde Hoje',
      editGoals: 'Editar Metas',
      water: 'Água',
      stretch: 'Alongamento',
      cups: 'copos',
      sessions: 'pausas',
      logWater: '+1 Água',
      logStretch: '+1 Alongamento',
      waterProgressLabel: 'Progresso diário de ingestão de água',
      stretchProgressLabel: 'Progresso diário de pausas de alongamento',
      pomodorosDone: 'Pomodoros concluídos',
    },
    connections: {
      title: 'Conexões',
      manage: 'Gerenciar',
      readOnlyBadge: 'Somente leitura',
      empty: 'Nenhum calendário conectado ainda. Adicione um feed ICS ou conta OAuth.',
      connected: 'Conectado',
      expired: 'Expirado',
      error: 'Erro',
      syncing: 'Sincronizando…',
      disabled: 'Desativado',
      reconnect: 'Reconectar',
      localAiLabel: 'IA Local',
      localAiOnline: 'Online',
      localAiDeterministic: 'Modo Determinístico',
      roadmapSlackDev: 'Slack FIFO e Tarefas Dev · v0.3.0',
      devMessagingLabel: 'Dev & Mensagens',
      devMessagingConfigure: 'Configurar',
      devMessagingConnectedCount: 'conectadas',
      writeEnabledBadge: 'Leitura/Escrita',
      providers: {
        google_calendar: 'Google Calendar',
        outlook: 'Outlook',
        ics: 'Feed ICS',
        slack: 'Slack',
        gitlab: 'GitLab',
        github: 'GitHub',
        clickup: 'ClickUp',
      },
    },
    timer: {
      idle: 'Pronto',
      running: 'Em andamento',
      paused: 'Pausado',
      noActiveBlock: 'Nenhum bloco ativo',
      start: 'Iniciar',
      pause: 'Pausar',
      resume: 'Retomar',
      complete: 'Concluir',
      snooze5: '+5m',
      snooze10: '+10m',
      skip: 'Pular',
      upNext: 'A Seguir',
      upNextEmpty: 'Nenhum outro bloco planejado hoje.',
    },
    timeline: {
      title: 'Linha do Tempo',
      workdaySummary: 'Jornada',
      sync: 'Sincronizar',
      syncing: 'Sincronizando…',
      newEvent: '+ Novo Evento',
      aiRebalance: 'Rebalancear IA',
      aiRebalancing: 'Rebalanceando…',
      aiOnlineBadge: 'IA Local Online',
      deterministicModeBadge: 'Modo Determinístico',
      rebalanceSourceAi: 'IA Local',
      rebalanceSourceDeterministic: 'Fallback Determinístico',
      nowBadge: 'AGORA',
      prevDay: 'Dia Anterior',
      nextDay: 'Próximo Dia',
      todayBtn: 'Hoje',
      selectDate: 'Selecionar data',
      workdayMapBtn: 'Mapa da Jornada',
      holidayBannerTitle: 'Feriado',
      holidayBannerBody:
        'Alertas de jornada e pausas são suprimidos automaticamente hoje.',
      filters: {
        all: 'Todos',
        focus: 'Foco',
        wellness: 'Bem-estar',
        meetings: 'Reuniões',
        triage: 'Triagem',
      },
      emptyFiltered: 'Nenhum bloco corresponde a este filtro.',
      hideLocally: 'Ocultar',
      unhideLocally: 'Restaurar',
      rsvpGoing: 'Vou ✓',
      rsvpDeclineNotify: 'Recusar e Notificar',
      rsvpAcceptedTag: 'Confirmado',
      rsvpDeclinedTag: 'Recusado',
      rsvpWriteDisabledHint: 'Ative Escrita Externa (opt-in) em Integrações para notificar o organizador.',
      hiddenMeetingsTitle: 'Reuniões ocultas localmente',
      hiddenLocallyTag: 'Oculta localmente',
      localTag: 'Local',
      blockTypes: {
        pomodoro: 'Foco',
        short_break: 'Pausa Curta',
        long_break: 'Pausa Longa',
        water: 'Água',
        lunch: 'Almoço',
        coffee: 'Café',
        snack: 'Lanche',
        stretch: 'Alongamento',
        triage: 'Triagem',
        meeting: 'Reunião',
      },
      blockStatuses: {
        planned: 'Planejado',
        active: 'Ativo',
        completed: 'Concluído',
        skipped: 'Pulado',
        snoozed: 'Adiado',
      },
    },
    miniWidget: {
      label: 'Mini-widget flutuante do timer',
      upNext: 'A Seguir',
      pause: 'Pausar timer',
      resume: 'Retomar timer',
      snooze5: 'Adiar 5 minutos',
      complete: 'Concluir bloco',
      hiddenByDnd: 'Oculto durante Auto-DND',
    },
    onboarding: {
      title: 'Bem-vindo ao Cadence',
      description:
        'Configure sua jornada em menos de um minuto. Calendários e integrações são opcionais e podem ser conectados depois.',
      startLabel: 'Início da Jornada',
      endLabel: 'Fim da Jornada',
      lunchLabel: 'Âncora de Almoço',
      hint: 'Tudo roda localmente em SQLite. Sem contas obrigatórias ou chaves na nuvem.',
      cta: 'Iniciar Jornada Saudável',
    },
    settings: {
      title: 'Preferências',
      description: 'Ajuste sua jornada, metas de bem-estar, feriados e backups locais.',
      tabs: {
        workday: 'Jornada e Pomodoro',
        wellness: 'Bem-estar e Pausas',
        holidays: 'Feriados',
        desktop: 'Desktop e Atalhos',
        backup: 'Backup e Dados',
      },
      startTime: 'Horário de início',
      endTime: 'Horário de término',
      workdays: 'Dias ativos (1=Seg … 7=Dom)',
      maxOvertime: 'Limite de hora extra (min)',
      pomodoroMin: 'Pomodoro (min)',
      shortBreakMin: 'Pausa curta (min)',
      longBreakMin: 'Pausa longa (min)',
      cyclesBeforeLong: 'Ciclos antes da pausa longa',
      waterGoal: 'Meta de água (copos)',
      waterCupMl: 'Tamanho do copo (ml)',
      stretchGoal: 'Meta de alongamento',
      stretchInterval: 'Intervalo de alongamento (min)',
      bundleMicroBreaks: 'Agrupar água e alongamento nas pausas Pomodoro',
      coffeeEnabled: 'Ativar âncora de café da manhã',
      coffeeTime: 'Horário do café',
      lunchTime: 'Horário do almoço',
      lunchDuration: 'Duração do almoço (min)',
      lunchTolerance: 'Tolerância de deslocamento do almoço (min)',
      snackEnabled: 'Ativar âncora de lanche da tarde',
      snackTime: 'Horário do lanche',
      locale: 'Idioma da interface (locale)',
      countryCode: 'País dos feriados',
      countryHint: 'Independente do idioma da UI. Usado na sincronização BrasilAPI / Nager.Date.',
      theme: 'Tema',
      themeOptions: {
        system: 'Sistema',
        dark: 'Escuro',
        light: 'Claro',
      },
      autoDndMeetings: 'Auto-DND durante reuniões ocupadas',
      autoOrchestrateWorkday: 'Auto-orquestrar jornada ao bater ponto',
      tier3Overlay: 'Ativar cartão de pausa calma (Nível 3)',
      widgetFadeIdle: 'Esmaecer mini-widget quando ocioso (65%)',
      alertPreviewSection: 'Prévia de Alertas',
      save: 'Salvar Preferências',
      cancel: 'Cancelar',
      holidays: {
        subtitle: 'Em cache offline no SQLite. Alertas de jornada e pausas ficam suprimidos em feriados.',
        countryBadgeLabel: 'País',
        independentNote: 'Independente do idioma da UI.',
        syncBtn: 'Sincronizar BrasilAPI / Nager.Date',
        syncing: 'Sincronizando…',
        empty: 'Nenhum feriado em cache para este ano ainda.',
        addTitle: 'Adicionar Feriado Municipal / Personalizado',
        dateLabel: 'Data do Feriado',
        nameLabel: 'Nome do Feriado',
        namePlaceholder: 'ex.: Aniversário da Cidade',
        scopeLabel: 'Escopo',
        scopes: {
          national: 'Nacional',
          state: 'Estadual',
          municipal: 'Municipal',
          custom: 'Personalizado',
        },
        sources: {
          brasilapi: 'BrasilAPI',
          nager_date: 'Nager.Date',
          manual: 'Manual',
        },
        addBtn: 'Adicionar Feriado',
        deleteBtn: 'Excluir',
        syncedMsg: 'Feriados sincronizados com sucesso.',
        addedMsg: 'Feriado personalizado adicionado.',
        deletedMsg: 'Feriado removido.',
        errorMsg: 'Não foi possível atualizar os feriados.',
        nameRequired: 'Informe o nome do feriado.',
      },
      backup: {
        securityBanner:
          'Backup local sanitizado: tokens OAuth e PATs ficam somente no Keychain do sistema e nunca são exportados.',
        exportTitle: 'Exportar Pacote JSON Versionado (schema v1.0)',
        exportHint: 'Inclui configurações da jornada, feriados personalizados, skills de IA e ponto.',
        exportFull: 'Backup Completo',
        exportSettings: 'Configurações e Skills',
        exportTimecard: 'Somente Ponto',
        exportSuccess: 'Arquivo de backup exportado:',
        exportError: 'Não foi possível exportar o backup.',
        importTitle: 'Importar Backup (.json)',
        importModeLabel: 'Modo de Importação',
        importMerge: 'Mesclar (seguro)',
        importReplace: 'Substituir',
        chooseFile: 'Importar arquivo JSON',
        importSuccess: 'Backup importado com sucesso.',
        importWarnings: 'Avisos:',
        importError: 'Backup rejeitado:',
        invalidJson: 'Arquivo JSON de backup inválido.',
        forbiddenSecret: 'Backup rejeitado: contém campo proibido de token ou segredo.',
        incompatibleSchema: 'Versão de schema incompatível (esperado "1.0").',
        noSections: 'O backup não contém seções reconhecidas do Cadence.',
        sectionsLabel: 'Seções restauradas:',
      },
    },
    newEvent: {
      title: 'Novo Evento Local',
      description: 'Adicione um bloco de foco, reunião ou pausa localmente.',
      eventTitle: 'Título',
      eventTitlePlaceholder: 'ex.: Foco profundo — arquitetura da API',
      startTime: 'Horário de início',
      durationMin: 'Duração (minutos)',
      blockType: 'Tipo de bloco',
      create: 'Adicionar Evento',
      cancel: 'Cancelar',
      localOnlyNotice:
        'Salvo localmente no SQLite do Cadence. Escrita em calendários externos chega na v0.3.0.',
      destination: 'Destino',
      destinationLocal: 'Somente Local (Cadence SQLite)',
      externalWriteNotice:
        'Criará este evento diretamente no calendário externo conectado (escopo opt-in ativo).',
    },
    integrations: {
      title: 'Integrações de Calendário',
      description:
        'Conecte calendários somente leitura e configure IA Local e Skills. Escritas externas chegam na v0.3.0.',
      tabs: {
        calendars: 'Calendários',
        dev: 'Dev & Mensagens',
        ai: 'IA Local e Skills',
      },
      externalWritesLabel: 'Escrita Externa',
      externalWritesHint: 'Escopo opt-in para criar eventos externos e enviar RSVP ao organizador.',
      dev: {
        securityNote:
          'Personal Access Tokens (PATs) são salvos exclusivamente no OS Keychain — nunca no SQLite, logs ou backups.',
        connectedTitle: 'Contas Dev & Mensagens Conectadas',
        empty: 'Nenhuma conta Dev ou Mensagens conectada ainda.',
        connectTitle: 'Conectar Conta via PAT (Slack / GitLab / GitHub / ClickUp)',
        providerLabel: 'Provedor',
        labelLabel: 'Rótulo da conta',
        baseUrlLabel: 'Base URL (opcional)',
        baseUrlPlaceholder: 'ex.: https://gitlab.empresa.com',
        tokenLabel: 'Personal Access Token (PAT)',
        tokenPlaceholder: 'Cole o token (armazenado no OS Keychain)',
        connectBtn: 'Conectar Conta',
        connectedMsg: 'Conta conectada e token salvo no OS Keychain.',
        errorMsg: 'Não foi possível conectar a conta:',
      },
      securityNote:
        'Tokens OAuth ficam exclusivamente no Keychain do sistema — nunca em SQLite, logs ou backups. Fluxos PKCE não usam client_secret.',
      connectedTitle: 'Contas Conectadas',
      connectIcsTitle: 'Conectar URL de Feed ICS',
      connectOAuthTitle: 'Conectar OAuth 2.0 PKCE (Somente Leitura)',
      provider: 'Provedor',
      accountLabel: 'Nome da conta',
      icsUrl: 'URL do feed ICS',
      clientId: 'Client ID OAuth informado pelo usuário',
      clientIdHint: 'Client ID público desktop PKCE. Nenhum client_secret é usado ou salvo.',
      connectIcsBtn: 'Conectar ICS',
      connectOAuthBtn: 'Iniciar Conexão PKCE',
      syncAll: 'Sincronizar Tudo',
      disconnect: 'Desconectar',
      reconnect: 'Reconectar',
      close: 'Fechar',
      invalidUrl: 'Informe uma URL http:// ou https:// válida.',
      localAi: {
        sectionTitle: 'Adaptador LLM Local (Somente Loopback)',
        enabledLabel: 'Ativar assistência de IA Local',
        providerLabel: 'Provedor',
        providers: {
          ollama: 'Ollama',
          openai_compatible: 'Compatível com OpenAI',
        },
        endpointLabel: 'Endpoint Loopback',
        endpointHint: 'Deve usar localhost, 127.0.0.1 ou ::1. Fallback determinístico após 3s.',
        modelLabel: 'Modelo',
        saveBtn: 'Salvar Configuração',
        testBtn: 'Testar Conexão',
        testing: 'Testando…',
        onlineStatus: 'Online',
        deterministicStatus: 'Modo Determinístico',
        savedMsg: 'Configuração de IA Local salva.',
        errorMsg: 'Erro de IA Local:',
        skillsTitle: 'Skills de Agente (~/.cadence/skills/)',
        searchPlaceholder: 'Buscar skills…',
        newSkillBtn: '+ Nova Skill',
        skillNameLabel: 'Nome da Skill',
        fileNameLabel: 'Nome do Arquivo',
        temperatureLabel: 'Temperatura',
        systemPromptLabel: 'Prompt de Sistema (Markdown)',
        saveSkillBtn: 'Salvar Skill',
        deleteSkillBtn: 'Excluir Skill',
        savedSkillMsg: 'Skill salva.',
        deletedSkillMsg: 'Skill excluída.',
        emptySkills: 'Nenhuma skill corresponde à busca.',
        selectSkillHint: 'Selecione uma skill para editar ou crie uma nova.',
        builtInBadge: 'Nativa',
        customBadge: 'Personalizada',
        nameRequired: 'Nome e arquivo da skill são obrigatórios.',
      },
    },
    reports: {
      title: 'Relatórios de Atividades e Horas',
      description: 'Análise local em SQLite para foco, saldo de horas e bem-estar.',
      badge: 'Análise SQLite Local',
      tabs: {
        daily: 'Relatório Diário',
        monthly: 'Relatório Mensal',
      },
      selectDate: 'Selecionar Dia',
      selectMonth: 'Selecionar Mês',
      emptyTitle: 'Nenhuma atividade registrada ainda',
      emptyBody:
        'Inicie sua jornada ou conclua um bloco de foco nesta data para ver os indicadores diários.',
      clockRange: 'Entrada → Saída',
      workedTarget: 'Trabalhado / Meta',
      balance: 'Saldo',
      onTarget: 'Na Meta',
      overtime: 'Hora Extra',
      deficit: 'Déficit',
      lunchDuration: 'Duração do Almoço',
      lunchAllowance: 'Tolerância',
      lunchOverrun: 'excedente',
      wellnessAdherence: 'Adesão de Bem-estar',
      pomodoros: 'Pomodoros',
      totalWorked: 'Total Trabalhado',
      hourBank: 'Banco de Horas',
      avgWellness: 'Bem-estar Médio',
      perDay: '/ dia',
      trackedSummary: 'registrados',
      holidaysLabel: 'feriados',
      timeDistribution: 'Distribuição de Tempo',
      categories: {
        focus: 'Foco',
        meeting: 'Reuniões',
        triage: 'Triagem',
        wellness: 'Bem-estar',
      },
      activityCols: {
        time: 'Hora',
        activity: 'Atividade',
        category: 'Categoria',
        status: 'Status',
      },
      timesheetCols: {
        date: 'Data',
        clockRange: 'Período',
        lunch: 'Almoço',
        worked: 'Trabalhado',
        balance: 'Saldo',
        pomos: 'Pomos',
        wellness: 'Saúde',
      },
      holidayRowPrefix: 'Feriado',
      holidayZeroTarget: '0m meta',
      liveTag: 'AO VIVO',
      exportCsv: 'Exportar CSV',
      copyMarkdown: 'Copiar Markdown',
      csvExported: 'CSV exportado:',
      mdCopied: 'Relatório Markdown copiado para a área de transferência.',
      mdFallback: 'Área de transferência indisponível. Use Exportar CSV.',
      exportError: 'Não foi possível exportar o relatório.',
      close: 'Fechar',
    },
    windDown: {
      title: 'Resumo de Fim de Dia',
      description: 'Uma revisão rápida de 30 segundos do seu foco, saúde e banco de horas.',
      workedVsTarget: 'Trabalhado vs Meta',
      lunchDelta: 'Delta de Almoço',
      balance: 'Saldo do Dia',
      pomodoros: 'Pomodoros Feitos',
      water: 'Água',
      stretch: 'Alongamento',
      overtimeLogged: 'Hora Extra Registrada',
      authorizeTitle: 'Autorizar Hora Extra com Limite',
      minutes: 'Minutos',
      reason: 'Motivo (opcional)',
      reasonPlaceholder: 'ex.: Finalizando checklist de release',
      authorizeBtn: 'Autorizar Extra',
      close: 'Fechar',
    },
    sleepGap: {
      title: 'Tempo Ausente Detectado',
      description:
        'Seu sistema retornou após uma pausa. Como o Cadence deve classificar este intervalo no ponto?',
      durationLabel: 'Intervalo detectado',
      lunchOrBreak: 'Almoço / Pausa',
      offlineWork: 'Trabalho Offline',
    },
    alerts: {
      toastTitle: 'Check-in de Água + Alongamento',
      toastBody: 'Ciclo Pomodoro concluído. Beba 250ml de água e alongue por 2 minutos.',
      done: 'Feito',
      snooze5: 'Adiar +5m',
      skip: 'Pular',
      dismiss: 'Dispensar',
      calmBreakTitle: 'Hora da Pausa Calma',
      calmBreakBody:
        'Afaste-se da tela por alguns instantes. Hidrate-se, relaxe os ombros e respire.',
      startBreak: 'Iniciar Pausa',
      delay15: 'Adiar 15m',
    },
    demandHub: {
      title: 'Central de Demandas e Tarefas',
      collapsePanel: 'Recolher painel direito',
      expandPanel: 'Expandir painel direito',
      tabs: {
        slack: 'Slack FIFO',
        tasks: 'Tarefas',
      },
      slack: {
        sync: 'Sincronizar',
        syncing: 'Sincronizando…',
        searchPlaceholder: 'Buscar demandas do Slack…',
        emptyTitle: 'Fila limpa',
        emptyBody: 'Todas as demandas do Slack foram tratadas. Aproveite seu bloco de foco!',
        urgentBadge: 'Urgente',
        replyBtn: 'Responder / Opções IA',
        closeDrawer: 'Fechar',
        drafting: 'Gerando opções de resposta…',
        aiOptionsTitle: 'Opções de Resposta IA',
        sourceAi: 'IA Local',
        sourceDeterministic: 'Determinístico',
        replyPlaceholder: 'Edite a resposta antes de enviar ao Slack…',
        sendToSlack: 'Enviar ao Slack',
        sending: 'Enviando…',
        copy: 'Copiar',
        copied: 'Copiado!',
        markDone: 'Concluir',
        defer: 'Adiar',
        sentNotice: 'Resposta enviada ao Slack e item concluído.',
        hitlNotice: 'Human-in-the-Loop: respostas nunca são enviadas automaticamente.',
      },
      tasks: {
        sync: 'Sincronizar',
        syncing: 'Sincronizando…',
        searchPlaceholder: 'Buscar GitLab, GitHub, ClickUp…',
        filters: {
          all: 'Todas',
          gitlab: 'GitLab',
          github: 'GitHub',
          clickup: 'ClickUp',
          failedCi: 'CI Falhou',
        },
        autoMap: 'Auto-Mapear',
        autoMapping: 'Mapeando…',
        aiRank: 'Ranque IA',
        aiRanking: 'Ranqueando…',
        rankBadge: 'Rank',
        pipeline: {
          passing: 'Passou',
          failed: 'Falhou',
          running: 'Rodando',
          pending: 'Pendente',
        },
        correlatedWith: 'Vinculada',
        linkClickUp: 'Vincular ClickUp…',
        unlink: 'Desvincular',
        bindToPomodoro: 'Vincular ao Pomodoro',
        boundNotice: 'Tarefa vinculada ao bloco Pomodoro.',
        noPomodoroBlock: 'Nenhum bloco Pomodoro planejado disponível hoje.',
        emptyTitle: 'Nenhuma tarefa encontrada',
        emptyBody: 'Tente outro filtro ou sincronize suas contas conectadas.',
        openExternal: 'Abrir no navegador',
      },
    },
    adjustTimecard: {
      button: 'Ajustar',
      title: 'Ajustar Batidas',
      description: 'Corrija manualmente ou registre batidas retroativas da jornada.',
      dateLabel: 'Data da Jornada',
      clockIn: 'Entrada',
      lunchOut: 'Saída Almoço',
      lunchIn: 'Volta Almoço',
      clockOut: 'Saída',
      reasonLabel: 'Motivo (opcional)',
      reasonPlaceholder: 'ex.: Esqueci de bater o ponto após a daily',
      adjustedBadge: 'Ajustado',
      save: 'Salvar Ajuste',
      cancel: 'Cancelar',
      validationError: 'Não foi possível salvar o ajuste. Verifique a data e a ordem cronológica.',
    },
    timeOff: {
      sectionTitle: 'Ausências (Férias e Folgas)',
      subtitle: 'Meta de 0m e alertas suprimidos nas datas de férias e folgas.',
      kindLabel: 'Tipo',
      vacation: 'Férias',
      dayOff: 'Folga',
      startDate: 'Data Inicial',
      endDate: 'Data Final',
      labelLabel: 'Descrição',
      labelPlaceholder: 'ex.: Férias de Julho',
      addBtn: 'Adicionar Ausência',
      deleteBtn: 'Remover',
      empty: 'Nenhuma férias ou folga agendada.',
      addedMsg: 'Ausência salva.',
      deletedMsg: 'Ausência removida.',
      errorMsg: 'Não foi possível atualizar ausências.',
    },
    updates: {
      sectionTitle: 'Atualizações do Aplicativo',
      available: 'Atualização disponível',
      downloadRelease: 'Baixar Release',
      checkForUpdates: 'Verificar atualizações',
      checking: 'Verificando…',
      upToDate: 'Você está atualizado',
      unavailable: 'Verificação indisponível',
      dismiss: 'Dispensar',
    },
    workdayMap: {
      title: 'Mapa da Jornada',
      description: 'Visão mensal de dias trabalhados, saldo de horas, folgas e pontos pendentes.',
      journeyStartDate: 'Início da Jornada',
      prevMonth: 'Mês Anterior',
      nextMonth: 'Próximo Mês',
      workedDays: 'Trabalhados',
      missingPunches: 'Pendentes',
      timeOffDays: 'Folgas',
      monthBalance: 'Saldo',
      viewDay: 'Ver Dia',
      adjustPunches: 'Ajustar Ponto',
      weekdays: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
      statuses: {
        on_target: 'No Alvo',
        overtime: 'Hora Extra',
        deficit: 'Déficit',
        in_progress: 'Em Andamento',
        missing_punch: 'Ponto Pendente',
        pre_tracking: 'Pré-rastreio',
        holiday: 'Feriado',
        vacation: 'Férias',
        day_off: 'Folga',
        weekend: 'Fim de Semana',
        future: 'Agendado',
      },
    },
    common: {
      loading: 'Carregando Cadence…',
      errorTitle: 'Não foi possível carregar o Cadence',
      retry: 'Tentar novamente',
      close: 'Fechar',
      minutesShort: 'm',
    },
  },
  es: {
    appName: 'Cadence',
    alphaBadge: 'BETA',
    localeLabel: 'Idioma',
    header: {
      reports: 'Informes',
      settings: 'Ajustes',
      autoDndOn: 'DND: ON',
      autoDndOff: 'DND: OFF',
      themeDark: 'Oscuro',
      themeLight: 'Claro',
      windDown: 'Cierre',
      integrations: 'Integraciones',
      miniWidgetShow: 'Mini-Widget',
      miniWidgetHide: 'Ocultar Widget',
      previewAlerts: 'Probar Alertas',
      previewToast: 'Probar Toast Nivel 2',
      previewCalmBreak: 'Probar Pausa Calma Nivel 3',
      alertsSuppressedNote: 'Suprimidas mientras DND está activo',
      demandHubShow: 'Demandas',
      demandHubHide: 'Ocultar Hub',
    },
    timecard: {
      title: 'Registro Diario',
      statuses: {
        not_started: 'Sin Iniciar',
        working: 'Trabajando',
        lunch: 'En Almuerzo',
        ended: 'Finalizado',
      },
      clockIn: 'Entrada',
      lunchOut: 'Salida Almuerzo',
      lunchIn: 'Regreso Almuerzo',
      clockOut: 'Salida',
      reopen: 'Reabrir',
      worked: 'Trabajado',
      target: 'Meta',
      lunchDuration: 'Almuerzo',
      lunchOverrun: 'extra',
      expectedExit: 'Salida Estimada',
      balance: 'Balance',
      balanceDeficit: 'Déficit',
      balanceOnTarget: 'En Meta',
      balanceOvertime: 'Tiempo Extra',
      overtimeAuthorized: 'Extra autorizada',
      overtimeCapExceeded: 'Límite excedido',
      inProgressRemaining: 'En curso · faltan {remaining}',
      progressLabel: 'Progreso de la jornada',
      workdayMapBtn: 'Mapa de Jornada',
      viewingDateBanner: 'Viendo {date}',
      returnToToday: 'Volver a Hoy',
    },
    health: {
      title: 'Salud Hoy',
      editGoals: 'Editar Metas',
      water: 'Agua',
      stretch: 'Estiramiento',
      cups: 'vasos',
      sessions: 'pausas',
      logWater: '+1 Agua',
      logStretch: '+1 Estiramiento',
      waterProgressLabel: 'Progreso diario de agua',
      stretchProgressLabel: 'Progreso diario de estiramientos',
      pomodorosDone: 'Pomodoros completados',
    },
    connections: {
      title: 'Conexiones',
      manage: 'Gestionar',
      readOnlyBadge: 'Solo lectura',
      empty: 'No hay calendarios conectados. Añade un feed ICS o cuenta OAuth.',
      connected: 'Conectado',
      expired: 'Expirado',
      error: 'Error',
      syncing: 'Sincronizando…',
      disabled: 'Desactivado',
      reconnect: 'Reconectar',
      localAiLabel: 'IA Local',
      localAiOnline: 'Online',
      localAiDeterministic: 'Modo Determinista',
      roadmapSlackDev: 'Slack FIFO y Tareas Dev · v0.3.0',
      devMessagingLabel: 'Dev y Mensajería',
      devMessagingConfigure: 'Configurar',
      devMessagingConnectedCount: 'conectadas',
      writeEnabledBadge: 'Lectura/Escritura',
      providers: {
        google_calendar: 'Google Calendar',
        outlook: 'Outlook',
        ics: 'Feed ICS',
        slack: 'Slack',
        gitlab: 'GitLab',
        github: 'GitHub',
        clickup: 'ClickUp',
      },
    },
    timer: {
      idle: 'Listo',
      running: 'En curso',
      paused: 'Pausado',
      noActiveBlock: 'Sin bloque activo',
      start: 'Iniciar',
      pause: 'Pausar',
      resume: 'Reanudar',
      complete: 'Completar',
      snooze5: '+5m',
      snooze10: '+10m',
      skip: 'Omitir',
      upNext: 'Siguiente',
      upNextEmpty: 'No quedan bloques planificados hoy.',
    },
    timeline: {
      title: 'Línea de Tiempo',
      workdaySummary: 'Jornada',
      sync: 'Sincronizar',
      syncing: 'Sincronizando…',
      newEvent: '+ Nuevo Evento',
      aiRebalance: 'Rebalancear IA',
      aiRebalancing: 'Rebalanceando…',
      aiOnlineBadge: 'IA Local Online',
      deterministicModeBadge: 'Modo Determinista',
      rebalanceSourceAi: 'IA Local',
      rebalanceSourceDeterministic: 'Respaldo Determinista',
      nowBadge: 'AHORA',
      prevDay: 'Día Anterior',
      nextDay: 'Día Siguiente',
      todayBtn: 'Hoy',
      selectDate: 'Seleccionar fecha',
      workdayMapBtn: 'Mapa de Jornada',
      holidayBannerTitle: 'Festivo',
      holidayBannerBody:
        'Las alertas de jornada y pausas se suprimen automáticamente hoy.',
      filters: {
        all: 'Todos',
        focus: 'Enfoque',
        wellness: 'Bienestar',
        meetings: 'Reuniones',
        triage: 'Triaje',
      },
      emptyFiltered: 'Ningún bloque coincide con este filtro.',
      hideLocally: 'Ocultar',
      unhideLocally: 'Mostrar',
      rsvpGoing: 'Asistiré ✓',
      rsvpDeclineNotify: 'Rechazar y Notificar',
      rsvpAcceptedTag: 'Confirmado',
      rsvpDeclinedTag: 'Rechazado',
      rsvpWriteDisabledHint: 'Activa Escrituras Externas (opt-in) en Integraciones para notificar al organizador.',
      hiddenMeetingsTitle: 'Reuniones ocultas localmente',
      hiddenLocallyTag: 'Oculta localmente',
      localTag: 'Local',
      blockTypes: {
        pomodoro: 'Enfoque',
        short_break: 'Pausa Corta',
        long_break: 'Pausa Larga',
        water: 'Agua',
        lunch: 'Almuerzo',
        coffee: 'Café',
        snack: 'Merienda',
        stretch: 'Estiramiento',
        triage: 'Triaje',
        meeting: 'Reunión',
      },
      blockStatuses: {
        planned: 'Planificado',
        active: 'Activo',
        completed: 'Completado',
        skipped: 'Omitido',
        snoozed: 'Pospuesto',
      },
    },
    miniWidget: {
      label: 'Mini-widget flotante del temporizador',
      upNext: 'Siguiente',
      pause: 'Pausar temporizador',
      resume: 'Reanudar temporizador',
      snooze5: 'Posponer 5 minutos',
      complete: 'Completar bloque',
      hiddenByDnd: 'Oculto durante Auto-DND',
    },
    onboarding: {
      title: 'Bienvenido a Cadence',
      description:
        'Configura tu jornada en menos de un minuto. Los calendarios son opcionales y puedes conectarlos después.',
      startLabel: 'Inicio de Jornada',
      endLabel: 'Fin de Jornada',
      lunchLabel: 'Ancla de Almuerzo',
      hint: 'Todo se ejecuta localmente en SQLite. Sin cuentas ni claves en la nube.',
      cta: 'Iniciar Jornada Saludable',
    },
    settings: {
      title: 'Preferencias',
      description: 'Ajusta tu horario, metas de bienestar, festivos y copias locales.',
      tabs: {
        workday: 'Jornada y Pomodoro',
        wellness: 'Bienestar y Pausas',
        holidays: 'Festivos',
        desktop: 'Escritorio y Atajos',
        backup: 'Backup y Datos',
      },
      startTime: 'Hora de inicio',
      endTime: 'Hora de fin',
      workdays: 'Días laborables (1=Lun … 7=Dom)',
      maxOvertime: 'Límite de tiempo extra (min)',
      pomodoroMin: 'Pomodoro (min)',
      shortBreakMin: 'Pausa corta (min)',
      longBreakMin: 'Pausa larga (min)',
      cyclesBeforeLong: 'Ciclos antes de pausa larga',
      waterGoal: 'Meta de agua (vasos)',
      waterCupMl: 'Tamaño del vaso (ml)',
      stretchGoal: 'Meta de estiramiento',
      stretchInterval: 'Intervalo de estiramiento (min)',
      bundleMicroBreaks: 'Agrupar agua y estiramiento en pausas Pomodoro',
      coffeeEnabled: 'Activar pausa de café',
      coffeeTime: 'Hora del café',
      lunchTime: 'Hora del almuerzo',
      lunchDuration: 'Duración del almuerzo (min)',
      lunchTolerance: 'Tolerancia de almuerzo (min)',
      snackEnabled: 'Activar merienda de tarde',
      snackTime: 'Hora de la merienda',
      locale: 'Idioma de la interfaz (locale)',
      countryCode: 'País de festivos',
      countryHint: 'Independiente del idioma de la UI. Usado por BrasilAPI / Nager.Date.',
      theme: 'Tema',
      themeOptions: {
        system: 'Sistema',
        dark: 'Oscuro',
        light: 'Claro',
      },
      autoDndMeetings: 'Auto-DND en reuniones ocupadas',
      autoOrchestrateWorkday: 'Auto-orquestar jornada al fichar',
      tier3Overlay: 'Activar tarjeta de pausa calma (Nivel 3)',
      widgetFadeIdle: 'Atenuar mini-widget en reposo (65%)',
      alertPreviewSection: 'Vista previa de alertas',
      save: 'Guardar Preferencias',
      cancel: 'Cancelar',
      holidays: {
        subtitle: 'En caché offline en SQLite. Las alertas se suprimen en días festivos.',
        countryBadgeLabel: 'País',
        independentNote: 'Independiente del idioma de la UI.',
        syncBtn: 'Sincronizar BrasilAPI / Nager.Date',
        syncing: 'Sincronizando…',
        empty: 'Aún no hay festivos en caché para este año.',
        addTitle: 'Añadir Festivo Municipal / Personalizado',
        dateLabel: 'Fecha del Festivo',
        nameLabel: 'Nombre del Festivo',
        namePlaceholder: 'ej. Aniversario de la Ciudad',
        scopeLabel: 'Ámbito',
        scopes: {
          national: 'Nacional',
          state: 'Estatal',
          municipal: 'Municipal',
          custom: 'Personalizado',
        },
        sources: {
          brasilapi: 'BrasilAPI',
          nager_date: 'Nager.Date',
          manual: 'Manual',
        },
        addBtn: 'Añadir Festivo',
        deleteBtn: 'Eliminar',
        syncedMsg: 'Festivos sincronizados correctamente.',
        addedMsg: 'Festivo personalizado añadido.',
        deletedMsg: 'Festivo eliminado.',
        errorMsg: 'No se pudieron actualizar los festivos.',
        nameRequired: 'Introduce un nombre para el festivo.',
      },
      backup: {
        securityBanner:
          'Copia local sanitizada: los tokens OAuth y PAT viven solo en el llavero del sistema y nunca se exportan.',
        exportTitle: 'Exportar Paquete JSON Versionado (schema v1.0)',
        exportHint: 'Incluye ajustes, festivos, skills de IA y registros de jornada.',
        exportFull: 'Backup Completo',
        exportSettings: 'Ajustes y Skills',
        exportTimecard: 'Solo Registro',
        exportSuccess: 'Backup exportado:',
        exportError: 'No se pudo exportar el backup.',
        importTitle: 'Importar Backup (.json)',
        importModeLabel: 'Modo de Importación',
        importMerge: 'Combinar (seguro)',
        importReplace: 'Reemplazar',
        chooseFile: 'Importar archivo JSON',
        importSuccess: 'Backup importado correctamente.',
        importWarnings: 'Advertencias:',
        importError: 'Backup rechazado:',
        invalidJson: 'Archivo JSON de backup inválido.',
        forbiddenSecret: 'Backup rechazado: contiene campo prohibido de token o secreto.',
        incompatibleSchema: 'Versión de schema incompatible (se esperaba "1.0").',
        noSections: 'El backup no contiene secciones reconocidas.',
        sectionsLabel: 'Secciones restauradas:',
      },
    },
    newEvent: {
      title: 'Nuevo Evento Local',
      description: 'Añade un bloque local a tu agenda.',
      eventTitle: 'Título',
      eventTitlePlaceholder: 'ej. Trabajo profundo — arquitectura API',
      startTime: 'Hora de inicio',
      durationMin: 'Duración (minutos)',
      blockType: 'Tipo de bloque',
      create: 'Añadir Evento',
      cancel: 'Cancelar',
      localOnlyNotice:
        'Guardado localmente en SQLite de Cadence. Las escrituras externas llegan en v0.3.0.',
      destination: 'Destino',
      destinationLocal: 'Solo Local (Cadence SQLite)',
      externalWriteNotice:
        'Creará este evento directamente en tu calendario externo conectado (alcance opt-in activo).',
    },
    integrations: {
      title: 'Integraciones de Calendario',
      description:
        'Conecta calendarios de solo lectura y configura IA Local y Skills. Escrituras externas en v0.3.0.',
      tabs: {
        calendars: 'Calendarios',
        dev: 'Dev y Mensajería',
        ai: 'IA Local y Skills',
      },
      externalWritesLabel: 'Escrituras Externas',
      externalWritesHint: 'Alcance opt-in para crear eventos externos y notificar RSVP.',
      dev: {
        securityNote:
          'Los Personal Access Tokens (PAT) se guardan exclusivamente en tu OS Keychain — nunca en SQLite, logs ni backups.',
        connectedTitle: 'Cuentas Dev y Mensajería Conectadas',
        empty: 'Aún no hay cuentas de Dev o Mensajería conectadas.',
        connectTitle: 'Conectar Cuenta PAT (Slack / GitLab / GitHub / ClickUp)',
        providerLabel: 'Proveedor',
        labelLabel: 'Etiqueta de cuenta',
        baseUrlLabel: 'Base URL (opcional)',
        baseUrlPlaceholder: 'ej.: https://gitlab.empresa.com',
        tokenLabel: 'Personal Access Token (PAT)',
        tokenPlaceholder: 'Pega el token (guardado en OS Keychain)',
        connectBtn: 'Conectar Cuenta',
        connectedMsg: 'Cuenta conectada y token guardado en OS Keychain.',
        errorMsg: 'No se pudo conectar la cuenta:',
      },
      securityNote:
        'Los tokens OAuth viven solo en el llavero del sistema — nunca en SQLite, logs ni backups. PKCE no usa client_secret.',
      connectedTitle: 'Cuentas Conectadas',
      connectIcsTitle: 'Conectar URL ICS',
      connectOAuthTitle: 'Conectar OAuth 2.0 PKCE (Solo Lectura)',
      provider: 'Proveedor',
      accountLabel: 'Etiqueta de cuenta',
      icsUrl: 'URL del feed ICS',
      clientId: 'Client ID OAuth del usuario',
      clientIdHint: 'Client ID público de escritorio PKCE. Sin client_secret.',
      connectIcsBtn: 'Conectar ICS',
      connectOAuthBtn: 'Iniciar Conexión PKCE',
      syncAll: 'Sincronizar Todo',
      disconnect: 'Desconectar',
      reconnect: 'Reconectar',
      close: 'Cerrar',
      invalidUrl: 'Introduce una URL http:// o https:// válida.',
      localAi: {
        sectionTitle: 'Adaptador LLM Local (Solo Loopback)',
        enabledLabel: 'Activar asistencia de IA Local',
        providerLabel: 'Proveedor',
        providers: {
          ollama: 'Ollama',
          openai_compatible: 'Compatible con OpenAI',
        },
        endpointLabel: 'Endpoint Loopback',
        endpointHint: 'Debe usar localhost, 127.0.0.1 o ::1. Respaldo determinista tras 3s.',
        modelLabel: 'Modelo',
        saveBtn: 'Guardar Config',
        testBtn: 'Probar Conexión',
        testing: 'Probando…',
        onlineStatus: 'Online',
        deterministicStatus: 'Modo Determinista',
        savedMsg: 'Configuración de IA Local guardada.',
        errorMsg: 'Error de IA Local:',
        skillsTitle: 'Skills de Agente (~/.cadence/skills/)',
        searchPlaceholder: 'Buscar skills…',
        newSkillBtn: '+ Nueva Skill',
        skillNameLabel: 'Nombre de la Skill',
        fileNameLabel: 'Nombre del Archivo',
        temperatureLabel: 'Temperatura',
        systemPromptLabel: 'Prompt de Sistema (Markdown)',
        saveSkillBtn: 'Guardar Skill',
        deleteSkillBtn: 'Eliminar Skill',
        savedSkillMsg: 'Skill guardada.',
        deletedSkillMsg: 'Skill eliminada.',
        emptySkills: 'Ninguna skill coincide con la búsqueda.',
        selectSkillHint: 'Selecciona una skill para editar o crea una nueva.',
        builtInBadge: 'Integrada',
        customBadge: 'Personalizada',
        nameRequired: 'El nombre y el archivo son obligatorios.',
      },
    },
    reports: {
      title: 'Informes de Actividad y Horas',
      description: 'Análisis local en SQLite de enfoque, balance y bienestar.',
      badge: 'Análisis SQLite Local',
      tabs: {
        daily: 'Informe Diario',
        monthly: 'Informe Mensual',
      },
      selectDate: 'Seleccionar Día',
      selectMonth: 'Seleccionar Mes',
      emptyTitle: 'Sin actividad registrada aún',
      emptyBody:
        'Inicia tu jornada o completa un bloque de enfoque en esta fecha para ver las métricas.',
      clockRange: 'Entrada → Salida',
      workedTarget: 'Trabajado / Meta',
      balance: 'Balance',
      onTarget: 'En Meta',
      overtime: 'Tiempo Extra',
      deficit: 'Déficit',
      lunchDuration: 'Duración Almuerzo',
      lunchAllowance: 'Permitido',
      lunchOverrun: 'extra',
      wellnessAdherence: 'Adherencia Bienestar',
      pomodoros: 'Pomodoros',
      totalWorked: 'Total Trabajado',
      hourBank: 'Banco de Horas',
      avgWellness: 'Bienestar Prom.',
      perDay: '/ día',
      trackedSummary: 'registrados',
      holidaysLabel: 'festivos',
      timeDistribution: 'Distribución del Tiempo',
      categories: {
        focus: 'Enfoque',
        meeting: 'Reuniones',
        triage: 'Triaje',
        wellness: 'Bienestar',
      },
      activityCols: {
        time: 'Hora',
        activity: 'Actividad',
        category: 'Categoría',
        status: 'Estado',
      },
      timesheetCols: {
        date: 'Fecha',
        clockRange: 'Horario',
        lunch: 'Almuerzo',
        worked: 'Trabajado',
        balance: 'Balance',
        pomos: 'Pomos',
        wellness: 'Salud',
      },
      holidayRowPrefix: 'Festivo',
      holidayZeroTarget: '0m meta',
      liveTag: 'VIVO',
      exportCsv: 'Exportar CSV',
      copyMarkdown: 'Copiar Markdown',
      csvExported: 'CSV exportado:',
      mdCopied: 'Informe Markdown copiado al portapapeles.',
      mdFallback: 'Portapapeles no disponible. Usa Exportar CSV.',
      exportError: 'No se pudo exportar el informe.',
      close: 'Cerrar',
    },
    windDown: {
      title: 'Resumen de Fin de Día',
      description: 'Un repaso de 30 segundos de tu enfoque, salud y balance.',
      workedVsTarget: 'Trabajado vs Meta',
      lunchDelta: 'Delta de Almuerzo',
      balance: 'Balance Diario',
      pomodoros: 'Pomodoros Hechos',
      water: 'Agua',
      stretch: 'Estiramiento',
      overtimeLogged: 'Tiempo Extra Registrado',
      authorizeTitle: 'Autorizar Tiempo Extra',
      minutes: 'Minutos',
      reason: 'Motivo (opcional)',
      reasonPlaceholder: 'ej. Terminando lista de release',
      authorizeBtn: 'Autorizar Extra',
      close: 'Cerrar',
    },
    sleepGap: {
      title: 'Tiempo Ausente Detectado',
      description:
        'El sistema se reanudó tras una inactividad. ¿Cómo clasificar este intervalo?',
      durationLabel: 'Intervalo detectado',
      lunchOrBreak: 'Almuerzo / Pausa',
      offlineWork: 'Trabajo Offline',
    },
    alerts: {
      toastTitle: 'Check-in de Agua + Estiramiento',
      toastBody: 'Pomodoro finalizado. Bebe 250ml de agua y estira durante 2 minutos.',
      done: 'Hecho',
      snooze5: 'Posponer +5m',
      skip: 'Omitir',
      dismiss: 'Descartar',
      calmBreakTitle: 'Momento de Pausa Calma',
      calmBreakBody: 'Aléjate de la pantalla brevemente. Hidrátate y respira.',
      startBreak: 'Iniciar Pausa',
      delay15: 'Posponer 15m',
    },
    demandHub: {
      title: 'Centro de Demandas y Tareas',
      collapsePanel: 'Contraer panel derecho',
      expandPanel: 'Expandir panel derecho',
      tabs: {
        slack: 'Slack FIFO',
        tasks: 'Tareas',
      },
      slack: {
        sync: 'Sincronizar',
        syncing: 'Sincronizando…',
        searchPlaceholder: 'Buscar demandas de Slack…',
        emptyTitle: 'Cola limpia',
        emptyBody: 'Todas las demandas de Slack fueron atendidas. ¡Disfruta tu bloque de enfoque!',
        urgentBadge: 'Urgente',
        replyBtn: 'Responder / Opciones IA',
        closeDrawer: 'Cerrar',
        drafting: 'Generando opciones de respuesta…',
        aiOptionsTitle: 'Opciones de Respuesta IA',
        sourceAi: 'IA Local',
        sourceDeterministic: 'Determinístico',
        replyPlaceholder: 'Edita la respuesta antes de enviar a Slack…',
        sendToSlack: 'Enviar a Slack',
        sending: 'Enviando…',
        copy: 'Copiar',
        copied: '¡Copiado!',
        markDone: 'Completar',
        defer: 'Posponer',
        sentNotice: 'Respuesta enviada a Slack y marcada como completada.',
        hitlNotice: 'Human-in-the-Loop: las respuestas nunca se envían automáticamente.',
      },
      tasks: {
        sync: 'Sincronizar',
        syncing: 'Sincronizando…',
        searchPlaceholder: 'Buscar GitLab, GitHub, ClickUp…',
        filters: {
          all: 'Todas',
          gitlab: 'GitLab',
          github: 'GitHub',
          clickup: 'ClickUp',
          failedCi: 'CI Falló',
        },
        autoMap: 'Auto-Mapear',
        autoMapping: 'Mapeando…',
        aiRank: 'Orden IA',
        aiRanking: 'Ordenando…',
        rankBadge: 'Rank',
        pipeline: {
          passing: 'Pasó',
          failed: 'Falló',
          running: 'Ejecutando',
          pending: 'Pendiente',
        },
        correlatedWith: 'Vinculada',
        linkClickUp: 'Vincular ClickUp…',
        unlink: 'Desvincular',
        bindToPomodoro: 'Vincular a Pomodoro',
        boundNotice: 'Tarea vinculada al bloque Pomodoro.',
        noPomodoroBlock: 'No hay bloques Pomodoro planificados hoy.',
        emptyTitle: 'Sin tareas coincidentes',
        emptyBody: 'Prueba otro filtro o sincroniza tus cuentas conectadas.',
        openExternal: 'Abrir en el navegador',
      },
    },
    adjustTimecard: {
      button: 'Ajustar',
      title: 'Ajustar Fichajes',
      description: 'Corrige manualmente o registra fichajes retroactivos de la jornada.',
      dateLabel: 'Fecha de Jornada',
      clockIn: 'Entrada',
      lunchOut: 'Salida Almuerzo',
      lunchIn: 'Regreso Almuerzo',
      clockOut: 'Salida',
      reasonLabel: 'Motivo (opcional)',
      reasonPlaceholder: 'ej.: Olvidé fichar tras la reunión diaria',
      adjustedBadge: 'Ajustado',
      save: 'Guardar Ajuste',
      cancel: 'Cancelar',
      validationError: 'No se pudo guardar el ajuste. Revisa la fecha y el orden cronológico.',
    },
    timeOff: {
      sectionTitle: 'Ausencias (Vacaciones y Día Libre)',
      subtitle: 'Meta de 0m y alertas suprimidas en vacaciones y días libres.',
      kindLabel: 'Tipo',
      vacation: 'Vacaciones',
      dayOff: 'Día Libre',
      startDate: 'Fecha Inicio',
      endDate: 'Fecha Fin',
      labelLabel: 'Etiqueta',
      labelPlaceholder: 'ej.: Vacaciones de Verano',
      addBtn: 'Añadir Ausencia',
      deleteBtn: 'Eliminar',
      empty: 'No hay vacaciones ni días libres programados.',
      addedMsg: 'Ausencia guardada.',
      deletedMsg: 'Ausencia eliminada.',
      errorMsg: 'No se pudo actualizar la ausencia.',
    },
    updates: {
      sectionTitle: 'Actualizaciones de la Aplicación',
      available: 'Actualización disponible',
      downloadRelease: 'Descargar Release',
      checkForUpdates: 'Buscar actualizaciones',
      checking: 'Buscando…',
      upToDate: 'Estás al día',
      unavailable: 'Comprobación no disponible',
      dismiss: 'Descartar',
    },
    workdayMap: {
      title: 'Mapa de Jornada',
      description: 'Resumen mensual de días trabajados, saldo de horas, ausencias y fichajes pendientes.',
      journeyStartDate: 'Inicio de Jornada',
      prevMonth: 'Mes Anterior',
      nextMonth: 'Mes Siguiente',
      workedDays: 'Trabajados',
      missingPunches: 'Pendientes',
      timeOffDays: 'Ausencias',
      monthBalance: 'Saldo',
      viewDay: 'Ver Día',
      adjustPunches: 'Ajustar Fichajes',
      weekdays: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
      statuses: {
        on_target: 'En Objetivo',
        overtime: 'Horas Extra',
        deficit: 'Déficit',
        in_progress: 'En Curso',
        missing_punch: 'Fichaje Pendiente',
        pre_tracking: 'Pre-seguimiento',
        holiday: 'Festivo',
        vacation: 'Vacaciones',
        day_off: 'Día Libre',
        weekend: 'Fin de Semana',
        future: 'Programado',
      },
    },
    common: {
      loading: 'Cargando Cadence…',
      errorTitle: 'No se pudo cargar Cadence',
      retry: 'Reintentar',
      close: 'Cerrar',
      minutesShort: 'm',
    },
  },
  it: {
    appName: 'Cadence',
    alphaBadge: 'BETA',
    localeLabel: 'Lingua',
    header: {
      reports: 'Report',
      settings: 'Impostazioni',
      autoDndOn: 'DND: ON',
      autoDndOff: 'DND: OFF',
      themeDark: 'Scuro',
      themeLight: 'Chiaro',
      windDown: 'Chiusura',
      integrations: 'Integrazioni',
      miniWidgetShow: 'Mini-Widget',
      miniWidgetHide: 'Nascondi Widget',
      previewAlerts: 'Prova Avvisi',
      previewToast: 'Prova Toast Livello 2',
      previewCalmBreak: 'Prova Pausa Calma Livello 3',
      alertsSuppressedNote: 'Disattivati mentre DND è attivo',
      demandHubShow: 'Demand Hub',
      demandHubHide: 'Nascondi Hub',
    },
    timecard: {
      title: 'Cartellino Giornaliero',
      statuses: {
        not_started: 'Non Iniziato',
        working: 'Al Lavoro',
        lunch: 'In Pausa Pranzo',
        ended: 'Terminato',
      },
      clockIn: 'Entrata',
      lunchOut: 'Uscita Pranzo',
      lunchIn: 'Rientro Pranzo',
      clockOut: 'Uscita',
      reopen: 'Riapri',
      worked: 'Lavorato',
      target: 'Obiettivo',
      lunchDuration: 'Pranzo',
      lunchOverrun: 'extra',
      expectedExit: 'Uscita Prevista',
      balance: 'Saldo Ore',
      balanceDeficit: 'Deficit',
      balanceOnTarget: 'In Obiettivo',
      balanceOvertime: 'Straordinario',
      overtimeAuthorized: 'Straordinario autorizzato',
      overtimeCapExceeded: 'Limite superato',
      inProgressRemaining: 'In corso · mancano {remaining}',
      progressLabel: 'Avanzamento giornata',
      workdayMapBtn: 'Mappa Giornata',
      viewingDateBanner: 'Visualizzando {date}',
      returnToToday: 'Torna a Oggi',
    },
    health: {
      title: 'Benessere Oggi',
      editGoals: 'Modifica Obiettivi',
      water: 'Acqua',
      stretch: 'Stretching',
      cups: 'bicchieri',
      sessions: 'pause',
      logWater: '+1 Acqua',
      logStretch: '+1 Stretching',
      waterProgressLabel: 'Progresso giornaliero acqua',
      stretchProgressLabel: 'Progresso giornaliero stretching',
      pomodorosDone: 'Pomodori completati',
    },
    connections: {
      title: 'Connessioni',
      manage: 'Gestisci',
      readOnlyBadge: 'Sola lettura',
      empty: 'Nessun calendario connesso. Aggiungi un feed ICS o account OAuth.',
      connected: 'Connesso',
      expired: 'Scaduto',
      error: 'Errore',
      syncing: 'Sincronizzazione…',
      disabled: 'Disattivato',
      reconnect: 'Riconnetti',
      localAiLabel: 'IA Locale',
      localAiOnline: 'Online',
      localAiDeterministic: 'Modalità Deterministica',
      roadmapSlackDev: 'Slack FIFO e Task Dev · v0.3.0',
      devMessagingLabel: 'Dev e Messaggistica',
      devMessagingConfigure: 'Configura',
      devMessagingConnectedCount: 'connessi',
      writeEnabledBadge: 'Lettura/Scrittura',
      providers: {
        google_calendar: 'Google Calendar',
        outlook: 'Outlook',
        ics: 'Feed ICS',
        slack: 'Slack',
        gitlab: 'GitLab',
        github: 'GitHub',
        clickup: 'ClickUp',
      },
    },
    timer: {
      idle: 'Pronto',
      running: 'Attivo',
      paused: 'In pausa',
      noActiveBlock: 'Nessun blocco attivo',
      start: 'Avvia',
      pause: 'Pausa',
      resume: 'Riprendi',
      complete: 'Completa',
      snooze5: '+5m',
      snooze10: '+10m',
      skip: 'Salta',
      upNext: 'Prossimi',
      upNextEmpty: 'Nessun altro blocco pianificato oggi.',
    },
    timeline: {
      title: 'Timeline Giornaliera',
      workdaySummary: 'Giornata',
      sync: 'Sincronizza',
      syncing: 'Sincronizzazione…',
      newEvent: '+ Nuovo Evento',
      aiRebalance: 'Ribilancia IA',
      aiRebalancing: 'Ribilanciamento…',
      aiOnlineBadge: 'IA Locale Online',
      deterministicModeBadge: 'Modalità Deterministica',
      rebalanceSourceAi: 'IA Locale',
      rebalanceSourceDeterministic: 'Fallback Deterministico',
      nowBadge: 'ORA',
      prevDay: 'Giorno Precedente',
      nextDay: 'Giorno Successivo',
      todayBtn: 'Oggi',
      selectDate: 'Seleziona data',
      workdayMapBtn: 'Mappa Giornata',
      holidayBannerTitle: 'Festività',
      holidayBannerBody:
        'Gli avvisi di giornata e pause vengono soppressi automaticamente oggi.',
      filters: {
        all: 'Tutti',
        focus: 'Focus',
        wellness: 'Benessere',
        meetings: 'Riunioni',
        triage: 'Triage',
      },
      emptyFiltered: 'Nessun blocco corrisponde a questo filtro.',
      hideLocally: 'Nascondi',
      unhideLocally: 'Mostra',
      rsvpGoing: 'Partecipo ✓',
      rsvpDeclineNotify: 'Rifiuta e Notifica',
      rsvpAcceptedTag: 'Confermato',
      rsvpDeclinedTag: 'Rifiutato',
      rsvpWriteDisabledHint: 'Abilita Scritture Esterne (opt-in) in Integrazioni per notificare l’organizzatore.',
      hiddenMeetingsTitle: 'Riunioni nascoste localmente',
      hiddenLocallyTag: 'Nascosta localmente',
      localTag: 'Locale',
      blockTypes: {
        pomodoro: 'Focus',
        short_break: 'Pausa Breve',
        long_break: 'Pausa Lunga',
        water: 'Acqua',
        lunch: 'Pranzo',
        coffee: 'Caffè',
        snack: 'Spuntino',
        stretch: 'Stretching',
        triage: 'Triage',
        meeting: 'Riunione',
      },
      blockStatuses: {
        planned: 'Pianificato',
        active: 'Attivo',
        completed: 'Completato',
        skipped: 'Saltato',
        snoozed: 'Posticipato',
      },
    },
    miniWidget: {
      label: 'Mini-widget timer flottante',
      upNext: 'Prossimi',
      pause: 'Metti in pausa timer',
      resume: 'Riprendi timer',
      snooze5: 'Posticipa di 5 minuti',
      complete: 'Completa blocco',
      hiddenByDnd: 'Nascosto durante Auto-DND',
    },
    onboarding: {
      title: 'Benvenuto in Cadence',
      description:
        'Configura la tua giornata in meno di un minuto. I calendari sono opzionali.',
      startLabel: 'Inizio Giornata',
      endLabel: 'Fine Giornata',
      lunchLabel: 'Orario Pranzo',
      hint: 'Tutto resta locale in SQLite. Nessun account richiesto.',
      cta: 'Avvia Giornata Sana',
    },
    settings: {
      title: 'Preferenze',
      description: 'Personalizza orari, benessere, festività e backup locali.',
      tabs: {
        workday: 'Giornata e Pomodoro',
        wellness: 'Benessere e Pause',
        holidays: 'Festività',
        desktop: 'Desktop e Scorciatoie',
        backup: 'Backup e Dati',
      },
      startTime: 'Orario di inizio',
      endTime: 'Orario di fine',
      workdays: 'Giorni lavorativi (1=Lun … 7=Dom)',
      maxOvertime: 'Limite straordinari (min)',
      pomodoroMin: 'Pomodoro (min)',
      shortBreakMin: 'Pausa breve (min)',
      longBreakMin: 'Pausa lunga (min)',
      cyclesBeforeLong: 'Cicli prima della pausa lunga',
      waterGoal: 'Obiettivo acqua (bicchieri)',
      waterCupMl: 'Dimensione bicchiere (ml)',
      stretchGoal: 'Obiettivo stretching',
      stretchInterval: 'Intervallo stretching (min)',
      bundleMicroBreaks: 'Raggruppa acqua e stretching nelle pause Pomodoro',
      coffeeEnabled: 'Attiva pausa caffè',
      coffeeTime: 'Orario caffè',
      lunchTime: 'Orario pranzo',
      lunchDuration: 'Durata pranzo (min)',
      lunchTolerance: 'Tolleranza pranzo (min)',
      snackEnabled: 'Attiva spuntino pomeridiano',
      snackTime: 'Orario spuntino',
      locale: 'Lingua interfaccia (locale)',
      countryCode: 'Paese festività',
      countryHint: 'Indipendente dalla lingua UI. Usato da BrasilAPI / Nager.Date.',
      theme: 'Tema',
      themeOptions: {
        system: 'Sistema',
        dark: 'Scuro',
        light: 'Chiaro',
      },
      autoDndMeetings: 'Auto-DND durante riunioni occupate',
      autoOrchestrateWorkday: 'Auto-orchestra giornata alla timbratura',
      tier3Overlay: 'Attiva scheda pausa calma (Livello 3)',
      widgetFadeIdle: 'Attenua mini-widget quando inattivo (65%)',
      alertPreviewSection: 'Anteprima Avvisi',
      save: 'Salva Preferenze',
      cancel: 'Annulla',
      holidays: {
        subtitle: 'In cache offline in SQLite. Gli avvisi sono soppressi nei giorni festivi.',
        countryBadgeLabel: 'Paese',
        independentNote: 'Indipendente dalla lingua UI.',
        syncBtn: 'Sincronizza BrasilAPI / Nager.Date',
        syncing: 'Sincronizzazione…',
        empty: 'Nessuna festività in cache per quest’anno.',
        addTitle: 'Aggiungi Festività Locale / Personalizzata',
        dateLabel: 'Data Festività',
        nameLabel: 'Nome Festività',
        namePlaceholder: 'es. Patrono della Città',
        scopeLabel: 'Ambito',
        scopes: {
          national: 'Nazionale',
          state: 'Regionale',
          municipal: 'Comunale',
          custom: 'Personalizzata',
        },
        sources: {
          brasilapi: 'BrasilAPI',
          nager_date: 'Nager.Date',
          manual: 'Manuale',
        },
        addBtn: 'Aggiungi Festività',
        deleteBtn: 'Elimina',
        syncedMsg: 'Festività sincronizzate con successo.',
        addedMsg: 'Festività personalizzata aggiunta.',
        deletedMsg: 'Festività rimossa.',
        errorMsg: 'Impossibile aggiornare le festività.',
        nameRequired: 'Inserisci il nome della festività.',
      },
      backup: {
        securityBanner:
          'Backup locale sanitizzato: token OAuth e PAT restano solo nel Portachiavi di sistema e non vengono mai esportati.',
        exportTitle: 'Esporta Pacchetto JSON Versionato (schema v1.0)',
        exportHint: 'Include impostazioni, festività, skill IA e cronologia cartellino.',
        exportFull: 'Backup Completo',
        exportSettings: 'Impostazioni e Skill',
        exportTimecard: 'Solo Cartellino',
        exportSuccess: 'Backup esportato:',
        exportError: 'Impossibile esportare il backup.',
        importTitle: 'Importa Backup (.json)',
        importModeLabel: 'Modalità Importazione',
        importMerge: 'Unisci (sicuro)',
        importReplace: 'Sostituisci',
        chooseFile: 'Importa file JSON',
        importSuccess: 'Backup importato con successo.',
        importWarnings: 'Avvisi:',
        importError: 'Backup rifiutato:',
        invalidJson: 'File JSON di backup non valido.',
        forbiddenSecret: 'Backup rifiutato: contiene campi proibiti di token o segreti.',
        incompatibleSchema: 'Versione schema incompatibile (attesa "1.0").',
        noSections: 'Il backup non contiene sezioni riconosciute.',
        sectionsLabel: 'Sezioni ripristinate:',
      },
    },
    newEvent: {
      title: 'Nuovo Evento Locale',
      description: 'Aggiungi un blocco locale alla timeline.',
      eventTitle: 'Titolo',
      eventTitlePlaceholder: 'es. Deep work — architettura API',
      startTime: 'Orario di inizio',
      durationMin: 'Durata (minuti)',
      blockType: 'Tipo blocco',
      create: 'Aggiungi Evento',
      cancel: 'Annulla',
      localOnlyNotice:
        'Salvato localmente in SQLite di Cadence. La scrittura esterna arriva nella v0.3.0.',
      destination: 'Destinazione',
      destinationLocal: 'Solo Locale (Cadence SQLite)',
      externalWriteNotice:
        'Creerà questo evento direttamente nel calendario esterno connesso (ambito opt-in attivo).',
    },
    integrations: {
      title: 'Integrazioni Calendario',
      description:
        'Collega calendari in sola lettura e configura IA Locale e Skill. Scritture esterne nella v0.3.0.',
      tabs: {
        calendars: 'Calendari',
        dev: 'Dev e Messaggistica',
        ai: 'IA Locale e Skill',
      },
      externalWritesLabel: 'Scritture Esterne',
      externalWritesHint: 'Ambito opt-in per creare eventi esterni e inviare RSVP.',
      dev: {
        securityNote:
          'I Personal Access Token (PAT) sono salvati esclusivamente nel tuo OS Keychain — mai in SQLite, log o backup.',
        connectedTitle: 'Account Dev e Messaggistica Connessi',
        empty: 'Nessun account Dev o Messaggistica connesso.',
        connectTitle: 'Connetti Account PAT (Slack / GitLab / GitHub / ClickUp)',
        providerLabel: 'Provider',
        labelLabel: 'Etichetta account',
        baseUrlLabel: 'Base URL (opzionale)',
        baseUrlPlaceholder: 'es.: https://gitlab.azienda.com',
        tokenLabel: 'Personal Access Token (PAT)',
        tokenPlaceholder: 'Incolla il token (salvato nel OS Keychain)',
        connectBtn: 'Connetti Account',
        connectedMsg: 'Account connesso e token salvato nel OS Keychain.',
        errorMsg: 'Impossibile connettere l’account:',
      },
      securityNote:
        'I token OAuth sono salvati solo nel Portachiavi di sistema — mai in SQLite, log o backup. PKCE non usa client_secret.',
      connectedTitle: 'Account Connessi',
      connectIcsTitle: 'Connetti URL Feed ICS',
      connectOAuthTitle: 'Connetti OAuth 2.0 PKCE (Sola Lettura)',
      provider: 'Provider',
      accountLabel: 'Nome account',
      icsUrl: 'URL feed ICS',
      clientId: 'Client ID OAuth fornito dall’utente',
      clientIdHint: 'Client ID pubblico desktop PKCE. Nessun client_secret.',
      connectIcsBtn: 'Connetti ICS',
      connectOAuthBtn: 'Avvia Connessione PKCE',
      syncAll: 'Sincronizza Tutto',
      disconnect: 'Disconnetti',
      reconnect: 'Riconnetti',
      close: 'Chiudi',
      invalidUrl: 'Inserisci un URL http:// o https:// valido.',
      localAi: {
        sectionTitle: 'Adattatore LLM Locale (Solo Loopback)',
        enabledLabel: 'Attiva assistenza IA Locale',
        providerLabel: 'Provider',
        providers: {
          ollama: 'Ollama',
          openai_compatible: 'Compatibile con OpenAI',
        },
        endpointLabel: 'Endpoint Loopback',
        endpointHint: 'Deve usare localhost, 127.0.0.1 o ::1. Fallback deterministico dopo 3s.',
        modelLabel: 'Modello',
        saveBtn: 'Salva Configurazione',
        testBtn: 'Test Connessione',
        testing: 'Test in corso…',
        onlineStatus: 'Online',
        deterministicStatus: 'Modalità Deterministica',
        savedMsg: 'Configurazione IA Locale salvata.',
        errorMsg: 'Errore IA Locale:',
        skillsTitle: 'Skill Agente (~/.cadence/skills/)',
        searchPlaceholder: 'Cerca skill…',
        newSkillBtn: '+ Nuova Skill',
        skillNameLabel: 'Nome Skill',
        fileNameLabel: 'Nome File',
        temperatureLabel: 'Temperatura',
        systemPromptLabel: 'Prompt di Sistema (Markdown)',
        saveSkillBtn: 'Salva Skill',
        deleteSkillBtn: 'Elimina Skill',
        savedSkillMsg: 'Skill salvata.',
        deletedSkillMsg: 'Skill eliminata.',
        emptySkills: 'Nessuna skill trovata.',
        selectSkillHint: 'Seleziona una skill da modificare o creane una nuova.',
        builtInBadge: 'Integrata',
        customBadge: 'Personalizzata',
        nameRequired: 'Nome e file della skill sono obbligatori.',
      },
    },
    reports: {
      title: 'Report Attività e Ore',
      description: 'Analisi locale in SQLite di focus, saldo ore e benessere.',
      badge: 'Analisi SQLite Locale',
      tabs: {
        daily: 'Report Giornaliero',
        monthly: 'Report Mensile',
      },
      selectDate: 'Seleziona Giorno',
      selectMonth: 'Seleziona Mese',
      emptyTitle: 'Nessuna attività registrata',
      emptyBody:
        'Avvia la giornata o completa un blocco di focus in questa data per vedere i KPI.',
      clockRange: 'Entrata → Uscita',
      workedTarget: 'Lavorato / Obiettivo',
      balance: 'Saldo',
      onTarget: 'In Obiettivo',
      overtime: 'Straordinario',
      deficit: 'Deficit',
      lunchDuration: 'Durata Pranzo',
      lunchAllowance: 'Consentito',
      lunchOverrun: 'extra',
      wellnessAdherence: 'Aderenza Benessere',
      pomodoros: 'Pomodori',
      totalWorked: 'Totale Lavorato',
      hourBank: 'Banca Ore',
      avgWellness: 'Benessere Medio',
      perDay: '/ giorno',
      trackedSummary: 'registrati',
      holidaysLabel: 'festività',
      timeDistribution: 'Distribuzione del Tempo',
      categories: {
        focus: 'Focus',
        meeting: 'Riunioni',
        triage: 'Triage',
        wellness: 'Benessere',
      },
      activityCols: {
        time: 'Ora',
        activity: 'Attività',
        category: 'Categoria',
        status: 'Stato',
      },
      timesheetCols: {
        date: 'Data',
        clockRange: 'Orario',
        lunch: 'Pranzo',
        worked: 'Lavorato',
        balance: 'Saldo',
        pomos: 'Pomodori',
        wellness: 'Salute',
      },
      holidayRowPrefix: 'Festività',
      holidayZeroTarget: '0m obiettivo',
      liveTag: 'LIVE',
      exportCsv: 'Esporta CSV',
      copyMarkdown: 'Copia Markdown',
      csvExported: 'CSV esportato:',
      mdCopied: 'Report Markdown copiato negli appunti.',
      mdFallback: 'Appunti non disponibili. Usa Esporta CSV.',
      exportError: 'Impossibile esportare il report.',
      close: 'Chiudi',
    },
    windDown: {
      title: 'Riepilogo di Fine Giornata',
      description: 'Una sintesi di 30 secondi di focus, benessere e saldo ore.',
      workedVsTarget: 'Lavorato vs Obiettivo',
      lunchDelta: 'Delta Pranzo',
      balance: 'Saldo Giornaliero',
      pomodoros: 'Pomodori Completati',
      water: 'Acqua',
      stretch: 'Stretching',
      overtimeLogged: 'Straordinario Registrato',
      authorizeTitle: 'Autorizza Straordinario',
      minutes: 'Minuti',
      reason: 'Motivo (opzionale)',
      reasonPlaceholder: 'es. Completamento checklist release',
      authorizeBtn: 'Autorizza Extra',
      close: 'Chiudi',
    },
    sleepGap: {
      title: 'Tempo Assente Rilevato',
      description:
        'Il sistema è ripreso dopo una pausa. Come classificare questo intervallo?',
      durationLabel: 'Intervallo rilevato',
      lunchOrBreak: 'Pranzo / Pausa',
      offlineWork: 'Lavoro Offline',
    },
    alerts: {
      toastTitle: 'Check-in Acqua + Stretching',
      toastBody: 'Ciclo Pomodoro completato. Bevi 250ml di acqua e fai 2 min di stretching.',
      done: 'Fatto',
      snooze5: 'Posticipa +5m',
      skip: 'Salta',
      dismiss: 'Chiudi',
      calmBreakTitle: 'Momento di Pausa Calma',
      calmBreakBody: 'Allontanati brevemente dallo schermo. Idratati e respira.',
      startBreak: 'Avvia Pausa',
      delay15: 'Posticipa 15m',
    },
    demandHub: {
      title: 'Hub Richieste e Task',
      collapsePanel: 'Comprimi pannello destro',
      expandPanel: 'Espandi pannello destro',
      tabs: {
        slack: 'Slack FIFO',
        tasks: 'Task',
      },
      slack: {
        sync: 'Sincronizza',
        syncing: 'Sincronizzazione…',
        searchPlaceholder: 'Cerca richieste Slack…',
        emptyTitle: 'Coda vuota',
        emptyBody: 'Tutte le richieste Slack sono state gestite. Goditi il tuo blocco di focus!',
        urgentBadge: 'Urgente',
        replyBtn: 'Rispondi / Opzioni IA',
        closeDrawer: 'Chiudi',
        drafting: 'Generazione opzioni IA…',
        aiOptionsTitle: 'Opzioni di Risposta IA',
        sourceAi: 'IA Locale',
        sourceDeterministic: 'Deterministico',
        replyPlaceholder: 'Modifica la risposta prima di inviare a Slack…',
        sendToSlack: 'Invia a Slack',
        sending: 'Invio…',
        copy: 'Copia',
        copied: 'Copiato!',
        markDone: 'Completa',
        defer: 'Rimanda',
        sentNotice: 'Risposta inviata a Slack e richiesta completata.',
        hitlNotice: 'Human-in-the-Loop: le risposte non vengono mai inviate automaticamente.',
      },
      tasks: {
        sync: 'Sincronizza',
        syncing: 'Sincronizzazione…',
        searchPlaceholder: 'Cerca GitLab, GitHub, ClickUp…',
        filters: {
          all: 'Tutti',
          gitlab: 'GitLab',
          github: 'GitHub',
          clickup: 'ClickUp',
          failedCi: 'CI Fallita',
        },
        autoMap: 'Auto-Mappa',
        autoMapping: 'Mappatura…',
        aiRank: 'Ordine IA',
        aiRanking: 'Ordinamento…',
        rankBadge: 'Rank',
        pipeline: {
          passing: 'Superata',
          failed: 'Fallita',
          running: 'In corso',
          pending: 'In attesa',
        },
        correlatedWith: 'Collegato',
        linkClickUp: 'Collega ClickUp…',
        unlink: 'Scollega',
        bindToPomodoro: 'Collega a Pomodoro',
        boundNotice: 'Task collegato al blocco Pomodoro.',
        noPomodoroBlock: 'Nessun blocco Pomodoro pianificato oggi.',
        emptyTitle: 'Nessun task corrispondente',
        emptyBody: 'Prova un altro filtro o sincronizza i tuoi account.',
        openExternal: 'Apri nel browser',
      },
    },
    adjustTimecard: {
      button: 'Modifica',
      title: 'Modifica Timbrature',
      description: 'Correggi manualmente o registra timbrature retroattive della giornata.',
      dateLabel: 'Data Lavorativa',
      clockIn: 'Entrata',
      lunchOut: 'Uscita Pranzo',
      lunchIn: 'Rientro Pranzo',
      clockOut: 'Uscita',
      reasonLabel: 'Motivo (opzionale)',
      reasonPlaceholder: 'es.: Dimenticato di timbrare dopo lo standup',
      adjustedBadge: 'Modificato',
      save: 'Salva Modifica',
      cancel: 'Annulla',
      validationError: 'Impossibile salvare la modifica. Controlla data e ordine cronologico.',
    },
    timeOff: {
      sectionTitle: 'Assenze (Ferie e Giorno Libero)',
      subtitle: 'Obiettivo 0m e avvisi soppressi durante ferie e giorni liberi.',
      kindLabel: 'Tipo',
      vacation: 'Ferie',
      dayOff: 'Giorno Libero',
      startDate: 'Data Inizio',
      endDate: 'Data Fine',
      labelLabel: 'Etichetta',
      labelPlaceholder: 'es.: Ferie Estive',
      addBtn: 'Aggiungi Assenza',
      deleteBtn: 'Elimina',
      empty: 'Nessuna feria o giorno libero programmato.',
      addedMsg: 'Assenza salvata.',
      deletedMsg: 'Assenza eliminata.',
      errorMsg: 'Impossibile aggiornare le assenze.',
    },
    updates: {
      sectionTitle: 'Aggiornamenti Applicazione',
      available: 'Aggiornamento disponibile',
      downloadRelease: 'Scarica Release',
      checkForUpdates: 'Controlla aggiornamenti',
      checking: 'Controllo…',
      upToDate: 'Sei aggiornato',
      unavailable: 'Controllo non disponibile',
      dismiss: 'Chiudi',
    },
    workdayMap: {
      title: 'Mappa Giornata',
      description: 'Panoramica mensile di giorni lavorati, saldo ore, assenze e timbrature mancanti.',
      journeyStartDate: 'Inizio Percorso',
      prevMonth: 'Mese Precedente',
      nextMonth: 'Mese Successivo',
      workedDays: 'Lavorati',
      missingPunches: 'Mancanti',
      timeOffDays: 'Assenze',
      monthBalance: 'Saldo',
      viewDay: 'Vedi Giorno',
      adjustPunches: 'Modifica Timbrature',
      weekdays: ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'],
      statuses: {
        on_target: 'In Obiettivo',
        overtime: 'Straordinario',
        deficit: 'Deficit',
        in_progress: 'In Corso',
        missing_punch: 'Timbratura Mancante',
        pre_tracking: 'Pre-tracciamento',
        holiday: 'Festività',
        vacation: 'Ferie',
        day_off: 'Giorno Libero',
        weekend: 'Fine Settimana',
        future: 'Programmato',
      },
    },
    common: {
      loading: 'Caricamento Cadence…',
      errorTitle: 'Impossibile caricare Cadence',
      retry: 'Riprova',
      close: 'Chiudi',
      minutesShort: 'm',
    },
  },
};

export function detectOsLocale(rawOverride?: string): Locale {
  const raw =
    rawOverride ??
    (typeof navigator !== 'undefined'
      ? navigator.languages?.[0] ?? navigator.language ?? 'en'
      : 'en');
  const normalized = raw.trim().toLowerCase();
  if (normalized.startsWith('pt')) return 'pt-BR';
  if (normalized.startsWith('es')) return 'es';
  if (normalized.startsWith('it')) return 'it';
  return 'en';
}

export function suggestedCountryForLocale(locale: Locale): string {
  switch (locale) {
    case 'pt-BR':
      return 'BR';
    case 'es':
      return 'ES';
    case 'it':
      return 'IT';
    case 'en':
    default:
      return 'US';
  }
}

export function useI18n(locale: Locale): Translations {
  return TRANSLATIONS[locale] ?? TRANSLATIONS.en;
}

export function formatCountdown(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const min = Math.floor(safe / 60);
  const sec = safe % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function formatMinutesHm(totalMin: number): string {
  const sign = totalMin < 0 ? '-' : '';
  const abs = Math.abs(Math.round(totalMin));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${sign}${h}h ${String(m).padStart(2, '0')}m`;
}

export function formatSignedMinutes(min: number): string {
  const rounded = Math.round(min);
  if (rounded > 0) return `+${rounded}m`;
  return `${rounded}m`;
}

export function formatTimeFromIso(iso: string | null, locale: Locale): string {
  if (!iso) return '—';
  const match = iso.match(/T(\d{2}):(\d{2})/);
  if (match && iso.endsWith('Z')) {
    const h = Number(match[1]);
    const m = Number(match[2]);
    const ref = new Date(Date.UTC(2025, 0, 1, h, m, 0));
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'UTC',
    }).format(ref);
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(11, 16) || iso;
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(parsed);
}

export function formatDateHeading(dateIso: string, locale: Locale): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

const DETERMINISTIC_BLOCK_TITLES: Record<Locale, Record<string, string>> = {
  en: {
    'Break · Water': 'Break · Water',
    'Break · Water + Stretch': 'Break · Water + Stretch',
    'Break · Stretch': 'Break · Stretch',
    'Short Break': 'Short Break',
    'Long Break': 'Long Break',
    'Lunch Break': 'Lunch Break',
    'Lunch': 'Lunch',
    'Morning Coffee': 'Morning Coffee',
    'Afternoon Snack': 'Afternoon Snack',
    'Morning Triage': 'Morning Triage',
    'Afternoon Triage': 'Afternoon Triage',
  },
  'pt-BR': {
    'Break · Water': 'Pausa · Água',
    'Break · Water + Stretch': 'Pausa · Água + Alongamento',
    'Break · Stretch': 'Pausa · Alongamento',
    'Short Break': 'Pausa Curta',
    'Long Break': 'Pausa Longa',
    'Lunch Break': 'Pausa para Almoço',
    'Lunch': 'Almoço',
    'Morning Coffee': 'Café da Manhã',
    'Afternoon Snack': 'Lanche da Tarde',
    'Morning Triage': 'Triagem da Manhã',
    'Afternoon Triage': 'Triagem da Tarde',
  },
  es: {
    'Break · Water': 'Pausa · Agua',
    'Break · Water + Stretch': 'Pausa · Agua + Estiramiento',
    'Break · Stretch': 'Pausa · Estiramiento',
    'Short Break': 'Pausa Corta',
    'Long Break': 'Pausa Larga',
    'Lunch Break': 'Pausa de Almuerzo',
    'Lunch': 'Almuerzo',
    'Morning Coffee': 'Café de la Mañana',
    'Afternoon Snack': 'Merienda de la Tarde',
    'Morning Triage': 'Triaje Matutino',
    'Afternoon Triage': 'Triaje Vespertino',
  },
  it: {
    'Break · Water': 'Pausa · Acqua',
    'Break · Water + Stretch': 'Pausa · Acqua + Stretching',
    'Break · Stretch': 'Pausa · Stretching',
    'Short Break': 'Pausa Breve',
    'Long Break': 'Pausa Lunga',
    'Lunch Break': 'Pausa Pranzo',
    'Lunch': 'Pranzo',
    'Morning Coffee': 'Caffè del Mattino',
    'Afternoon Snack': 'Spuntino Pomeridiano',
    'Morning Triage': 'Triage Mattutino',
    'Afternoon Triage': 'Triage Pomeridiano',
  },
};

export function localizeBlockTitle(title: string, locale: Locale): string {
  return DETERMINISTIC_BLOCK_TITLES[locale]?.[title] ?? title;
}
