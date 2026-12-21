import type { BlockStatus, BlockType, Locale, WorkdayStatus } from '../api/cadenceClient';

export interface Translations {
  appName: string;
  alphaBadge: string;
  localeLabel: string;
  header: {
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
    roadmapLocalAi: string;
    roadmapSlackDev: string;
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
      desktop: string;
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
    tier3Overlay: string;
    widgetFadeIdle: string;
    alertPreviewSection: string;
    save: string;
    cancel: string;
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
  };
  integrations: {
    title: string;
    description: string;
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
    alphaBadge: 'ALPHA',
    localeLabel: 'Language',
    header: {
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
      roadmapLocalAi: 'Local AI · v0.2.0',
      roadmapSlackDev: 'Slack FIFO & Dev Tasks · v0.3.0',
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
      description: 'Tune your workday schedule, wellness targets, and desktop behavior.',
      tabs: {
        workday: 'Workday & Pomodoro',
        wellness: 'Wellness & Breaks',
        desktop: 'Desktop & Shortcuts',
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
      countryHint: 'Independent from UI language. Used for holiday sync starting in v0.2.0.',
      theme: 'Theme',
      themeOptions: {
        system: 'System',
        dark: 'Dark',
        light: 'Light',
      },
      autoDndMeetings: 'Auto-DND during busy calendar meetings',
      tier3Overlay: 'Enable Tier 3 Calm Break Card overlay',
      widgetFadeIdle: 'Fade mini-widget when idle (65% opacity)',
      alertPreviewSection: 'Alert Preview',
      save: 'Save Preferences',
      cancel: 'Cancel',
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
    },
    integrations: {
      title: 'Calendar Integrations',
      description:
        'Connect read-only Google Calendar, Outlook, or ICS feeds. External writes arrive in v0.3.0.',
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
    alphaBadge: 'ALPHA',
    localeLabel: 'Idioma',
    header: {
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
      roadmapLocalAi: 'IA Local · v0.2.0',
      roadmapSlackDev: 'Slack FIFO e Tarefas Dev · v0.3.0',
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
      description: 'Ajuste sua jornada, metas de bem-estar e comportamento no desktop.',
      tabs: {
        workday: 'Jornada e Pomodoro',
        wellness: 'Bem-estar e Pausas',
        desktop: 'Desktop e Atalhos',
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
      countryHint: 'Independente do idioma da UI. Usado para feriados a partir da v0.2.0.',
      theme: 'Tema',
      themeOptions: {
        system: 'Sistema',
        dark: 'Escuro',
        light: 'Claro',
      },
      autoDndMeetings: 'Auto-DND durante reuniões ocupadas',
      tier3Overlay: 'Ativar cartão de pausa calma (Nível 3)',
      widgetFadeIdle: 'Esmaecer mini-widget quando ocioso (65%)',
      alertPreviewSection: 'Prévia de Alertas',
      save: 'Salvar Preferências',
      cancel: 'Cancelar',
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
    },
    integrations: {
      title: 'Integrações de Calendário',
      description:
        'Conecte Google Calendar, Outlook ou feeds ICS em modo somente leitura. Escritas externas chegam na v0.3.0.',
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
    alphaBadge: 'ALPHA',
    localeLabel: 'Idioma',
    header: {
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
      roadmapLocalAi: 'IA Local · v0.2.0',
      roadmapSlackDev: 'Slack FIFO y Tareas Dev · v0.3.0',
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
      description: 'Ajusta tu horario, metas de bienestar y opciones de escritorio.',
      tabs: {
        workday: 'Jornada y Pomodoro',
        wellness: 'Bienestar y Pausas',
        desktop: 'Escritorio y Atajos',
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
      countryHint: 'Independiente del idioma de la UI. Para festivos desde v0.2.0.',
      theme: 'Tema',
      themeOptions: {
        system: 'Sistema',
        dark: 'Oscuro',
        light: 'Claro',
      },
      autoDndMeetings: 'Auto-DND en reuniones ocupadas',
      tier3Overlay: 'Activar tarjeta de pausa calma (Nivel 3)',
      widgetFadeIdle: 'Atenuar mini-widget en reposo (65%)',
      alertPreviewSection: 'Vista previa de alertas',
      save: 'Guardar Preferencias',
      cancel: 'Cancelar',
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
    },
    integrations: {
      title: 'Integraciones de Calendario',
      description:
        'Conecta Google Calendar, Outlook o feeds ICS de solo lectura. Escrituras externas en v0.3.0.',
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
    alphaBadge: 'ALPHA',
    localeLabel: 'Lingua',
    header: {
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
      roadmapLocalAi: 'IA Locale · v0.2.0',
      roadmapSlackDev: 'Slack FIFO e Task Dev · v0.3.0',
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
      description: 'Personalizza orari, benessere e comportamento desktop.',
      tabs: {
        workday: 'Giornata e Pomodoro',
        wellness: 'Benessere e Pause',
        desktop: 'Desktop e Scorciatoie',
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
      countryHint: 'Indipendente dalla lingua UI. Usato per le festività da v0.2.0.',
      theme: 'Tema',
      themeOptions: {
        system: 'Sistema',
        dark: 'Scuro',
        light: 'Chiaro',
      },
      autoDndMeetings: 'Auto-DND durante riunioni occupate',
      tier3Overlay: 'Attiva scheda pausa calma (Livello 3)',
      widgetFadeIdle: 'Attenua mini-widget quando inattivo (65%)',
      alertPreviewSection: 'Anteprima Avvisi',
      save: 'Salva Preferenze',
      cancel: 'Annulla',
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
    },
    integrations: {
      title: 'Integrazioni Calendario',
      description:
        'Collega Google Calendar, Outlook o feed ICS in sola lettura. Scritture esterne nella v0.3.0.',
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
    common: {
      loading: 'Caricamento Cadence…',
      errorTitle: 'Impossibile caricare Cadence',
      retry: 'Riprova',
      close: 'Chiudi',
      minutesShort: 'm',
    },
  },
};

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
