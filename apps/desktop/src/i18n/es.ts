export const es = {
  app: {
    name: 'Moray',
    tagline: 'Cliente de APIs de escritorio',
    loading: 'Abriendo tus colecciones…',
    loadFailed:
      'No se pudo abrir la base de datos local. Reinicia la app; si el problema continúa, revisa los permisos de la carpeta de datos.',
  },
  common: {
    cancel: 'Cancelar',
    close: 'Cerrar',
    closeWindow: 'Cerrar ventana',
    create: 'Crear',
    rename: 'Renombrar',
    delete: 'Eliminar',
    saveAll: 'Guardar todo',
    save: 'Guardar',
    discard: 'Descartar',
    comingSoon: 'Disponible en una próxima versión',
  },
  tabs: {
    ariaLabel: 'Colecciones abiertas',
    add: 'Abrir colección',
    addHint: 'Abrir colección en una pestaña nueva (Ctrl+T)',
    close: 'Cerrar pestaña',
    hasDrafts: 'Tiene cambios sin guardar',
  },
  home: {
    greeting: (name: string) => `Hola, ${name}`,
    greetingAnonymous: 'Hola',
    subtitle: 'Elige una colección para seguir trabajando.',
    navLabel: 'Secciones',
    collections: 'Colecciones',
    shared: 'Compartidas conmigo',
    shortcuts: 'Atajos:',
    shortcutOpen: 'abrir',
    shortcutNew: 'nueva',
    goHome: 'Ir al inicio',
    newCollection: '+ Nueva colección',
    import: 'Importar…',
    searchLabel: 'Buscar colección',
    searchPlaceholder: 'Buscar por nombre o descripción…',
    filterLabel: 'Filtro',
    filters: { all: 'Todas', mine: 'Mías', shared: 'Compartidas' },
    sortLabel: 'Ordenar',
    sorts: { recent: 'Recientes', name: 'Nombre' },
    headings: { recent: 'Recientes', name: 'Por nombre' },
    noMatches: 'Ninguna colección coincide con tu búsqueda.',
    noShared: 'Aún nadie ha compartido una colección contigo.',
    onlyYou: 'Solo tú',
    noEnvironments: 'sin ambientes',
    loadFailed:
      'No se pudieron leer los detalles de tus colecciones. Reinicia la app si el problema continúa.',
    empty: {
      title: 'Empieza tu primer laboratorio',
      body: 'Una colección reúne tus endpoints con sus propios ambientes y variables. Crea una desde cero o trae las que ya usas.',
      create: { title: 'Crear colección', body: 'Empieza vacía y agrega tu primer endpoint.' },
      import: { title: 'Importar', body: 'Desde cURL, una colección de Postman u OpenAPI.' },
      example: {
        title: 'Probar el ejemplo',
        body: 'Una colección lista con ambientes y peticiones de prueba.',
      },
      sharedNote: 'Las colecciones que compartan contigo aparecerán aquí automáticamente.',
    },
  },
  newCollection: {
    title: 'Nueva colección',
    name: 'Nombre',
    description: 'Descripción (opcional)',
    descriptionPlaceholder: 'Para qué sirve esta colección',
    color: 'Color',
    colors: { siena: 'Siena', ocre: 'Ocre', salvia: 'Salvia', ultramar: 'Ultramar' },
    environments: 'Ambientes iniciales',
    environmentsHint: 'Opcional. Puedes cambiarlos después.',
    environmentName: 'Nombre del ambiente',
    useEnvironment: (name: string) => (name ? `Crear el ambiente ${name}` : 'Crear este ambiente'),
    baseUrl: (name: string) => (name ? `URL base de ${name}` : 'URL base'),
    baseUrlPlaceholder: 'URL base (opcional)',
    removeEnvironment: (name: string) => (name ? `Quitar ${name}` : 'Quitar el ambiente'),
    addEnvironment: '+ Agregar ambiente',
    variables: 'Variables de colección',
    variablesHint:
      'Opcional. Valen en todos los ambientes; un ambiente puede taparlas con su propio valor.',
    variableName: 'Nombre de la variable',
    variableValue: (name: string) => (name ? `Valor de ${name}` : 'Valor'),
    variableKind: (name: string) => (name ? `Tipo de ${name}` : 'Tipo'),
    kinds: { normal: 'Normal', secret: 'Secreta', protected: 'Protegida' },
    removeVariable: (name: string) => (name ? `Quitar ${name}` : 'Quitar la variable'),
    addVariable: '+ Agregar variable',
    variablesUsage:
      'Úsalas en cualquier campo con {{nombre}}. Las protegidas piden activar la bóveda.',
    firstEndpoint: 'Crear un primer endpoint vacío y abrirlo',
    submit: 'Crear colección',
    problems: {
      'name-required': 'Escribe un nombre para la colección.',
      'environment-name-required':
        'Cada ambiente marcado necesita un nombre. Escríbelo o desmárcalo.',
      'environment-name-duplicated': 'Dos ambientes tienen el mismo nombre. Cambia uno de los dos.',
      'variable-name-required':
        'Una variable tiene valor pero no nombre. Escríbelo o quita la fila.',
      'variable-name-invalid':
        'Un nombre de variable debe empezar con una letra o «_» y usar solo letras, números, «.», «-» y «_».',
      'variable-name-duplicated': 'Dos variables tienen el mismo nombre. Cambia una de las dos.',
    },
    failed: 'No se pudo crear la colección. No se guardó nada; inténtalo de nuevo.',
  },
  exampleCollection: {
    title: 'Colección de ejemplo',
    intro:
      'Una colección lista para explorar cómo funcionan ambientes, variables y scripts. Puedes editarla o borrarla cuando quieras.',
    endpoints: (count: number) => `${count} endpoints`,
    environments: (count: number) => `${count} ambientes`,
    environmentsDetail: (names: string) => `${names}, cada uno con su URL base`,
    variables: 'Variables de colección y de ambiente',
    variablesDetail: 'Incluye una secreta y una que sobrescribe a otra',
    scripts: 'Scripts con tests',
    scriptsDetail: 'Un login guarda el token y el siguiente endpoint lo usa',
    offline: 'Necesita conexión a internet: las peticiones van a servicios públicos de prueba.',
    submit: 'Crear colección de ejemplo',
    failed: 'No se pudo crear la colección de ejemplo. No se guardó nada; inténtalo de nuevo.',
  },
  newTab: {
    tabName: {
      list: 'Nueva pestaña',
      create: 'Nueva colección',
      import: 'Importar colección',
      example: 'Colección de ejemplo',
    },
    headings: {
      list: {
        title: '¿Qué colección quieres abrir aquí?',
        subtitle: 'Elige una existente o crea una nueva sin salir de esta pestaña.',
      },
      create: {
        title: 'Nueva colección',
        subtitle: 'Se crea con tu cuenta y se sincroniza en todos tus equipos.',
      },
      import: {
        title: 'Importar colección',
        subtitle: 'Trae tus endpoints desde otra herramienta.',
      },
      example: {
        title: 'Colección de ejemplo',
        subtitle: 'Para conocer Moray con peticiones reales a servicios de prueba.',
      },
    },
    openExisting: 'Abrir una colección',
    searchLabel: 'Buscar colección',
    searchPlaceholder: 'Buscar colección por nombre…',
    count: (count: number) => (count === 1 ? '1 colección' : `${count} colecciones`),
    openHere: 'Abrir aquí',
    alreadyOpen: 'Abierta · ir a su pestaña',
    oneTabNote:
      'Cada colección vive en una sola pestaña: si ya está abierta, Moray te lleva a ella en vez de duplicarla.',
    createLabel: 'Crear una colección',
    orCreate: 'O crea una nueva',
    options: {
      create: { title: 'Desde cero', body: 'Nombre, color y ambientes iniciales con su URL base.' },
      import: {
        title: 'Importar',
        body: 'Desde cURL, una colección de Postman u OpenAPI / Swagger.',
      },
      example: {
        title: 'Colección de ejemplo',
        body: 'Lista para probar ambientes, variables y scripts.',
      },
    },
    tabs: { create: 'Desde cero', import: 'Importar', example: 'Ejemplo' },
    backToExisting: '← Abrir existente',
    opensHere: 'Se abrirá en esta pestaña al crearla.',
    createAndOpen: 'Crear y abrir',
    createExampleAndOpen: 'Crear ejemplo y abrir',
    status: 'Pestaña nueva · sin colección',
    statusHint: '↑↓ moverse · Enter abrir · Esc volver a la pestaña anterior',
  },
  picker: {
    mine: 'Mis colecciones',
    empty: 'No hay colecciones que coincidan.',
    endpoints: (count: number) => (count === 1 ? '1 endpoint' : `${count} endpoints`),
    environments: (count: number) =>
      count === 0 ? 'sin ambientes' : count === 1 ? '1 ambiente' : `${count} ambientes`,
    edited: {
      now: 'editada ahora',
      minutes: (count: number) => `editada hace ${count} min`,
      hours: (count: number) => `editada hace ${count} h`,
      yesterday: 'editada ayer',
      days: (count: number) => `editada hace ${count} días`,
      date: (date: string) => `editada el ${date}`,
    },
  },
  sidebar: {
    open: 'Abiertos',
    openEmpty: 'Ningún endpoint abierto. Elige uno de la lista.',
    openEmptyCollection: 'Los endpoints que abras aparecerán aquí.',
    endpoints: 'Endpoints',
    newEndpoint: 'Nuevo endpoint',
    newFolder: 'Nueva carpeta',
    newFolderName: 'Nombre de la carpeta',
    renameFolder: 'Renombrar carpeta',
    untitled: 'Sin título',
    searchLabel: 'Buscar endpoint',
    searchPlaceholder: 'Buscar…  Ctrl+P',
    treeEmpty: 'Sin endpoints todavía',
    emptyEndpoint: '+ Endpoint',
    emptyFolder: '+ Carpeta',
    noResults: 'Ningún endpoint coincide con la búsqueda.',
    closeEndpoint: 'Cerrar endpoint',
    hasDraft: 'Tiene cambios sin guardar',
    environments: 'Ambientes',
    variables: 'Variables',
  },
  confirmDelete: {
    folderTitle: 'Eliminar carpeta',
    folderMessage: (name: string) =>
      `Se eliminará la carpeta «${name}» con todo su contenido. Esta acción no se puede deshacer desde la app.`,
    endpointTitle: 'Eliminar endpoint',
    endpointMessage: (name: string) => `Se eliminará el endpoint «${name}».`,
  },
  unsaved: {
    title: 'Cambios sin guardar',
    endpointMessage: (name: string) => `«${name}» tiene cambios sin guardar. ¿Qué quieres hacer?`,
    collectionMessage: 'Estos endpoints tienen cambios sin guardar. ¿Qué quieres hacer?',
  },
  main: {
    noCollections: 'Aún no tienes colecciones.',
    createFirst: 'Crear colección',
    empty: {
      title: 'Esta colección todavía no tiene endpoints',
      body: 'Crea el primero o tráelos de otra herramienta.',
      bodyWithBaseUrl: (environment: string) =>
        `Crea el primero o tráelos de otra herramienta. Con el ambiente **${environment}** activo, solo tendrás que escribir la ruta: la URL base ya está configurada.`,
      newEndpoint: '+ Nuevo endpoint',
      pasteCurl: 'Pegar un cURL',
      import: 'Importar…',
      tip: 'Consejo: agrupa endpoints en carpetas con **+ Carpeta** en la lista de la izquierda.',
    },
    noSelection: {
      title: 'Selecciona un endpoint',
      hint: 'Elige uno de la lista o búscalo con',
      recent: 'Recientes',
      actions: 'Acciones',
      newEndpoint: 'Nuevo endpoint',
      newFolder: 'Nueva carpeta',
      import: 'Importar…',
      environments: 'Ambientes de la colección',
    },
    contentLoadFailed:
      'No se pudo cargar el contenido de una colección abierta. Cierra su pestaña y vuelve a abrirla; si el problema continúa, reinicia la app y revisa los permisos de la carpeta de datos.',
  },
  editor: {
    unsaved: 'sin guardar',
    inheritedAuth: (type: string) => `(heredada: ${type})`,
    name: 'Nombre del endpoint',
    save: 'Guardar',
    copyCurl: 'Copiar cURL',
    curlCopied: 'cURL copiado',
    curlCopyFailed: 'No se pudo copiar al portapapeles. Revisa los permisos e inténtalo de nuevo.',
    curlRelativeUrl:
      'No se pudo armar el cURL: la ruta es relativa y el ambiente activo no tiene URL base. Elige otro ambiente o escribe la URL completa.',
    method: 'Método',
    url: 'URL',
    urlPlaceholder: 'https://api.ejemplo.com/ruta',
    pathPlaceholder: '/ruta',
    baseUrl: (value: string) => `URL base del ambiente activo: ${value}`,
    baseUrlUnused: 'No se usa la URL base',
    baseUrlStripped: 'Se quitó la URL base: el endpoint guarda solo la ruta.',
    tabsLabel: 'Secciones del endpoint',
    tabs: {
      params: 'Params',
      headers: 'Headers',
      body: 'Body',
      auth: 'Auth',
      preScript: 'Pre-script',
      postScript: 'Post-script',
    },
    hasContent: 'Tiene contenido',
    keyValue: {
      key: 'Clave',
      value: 'Valor',
      enabled: 'Activar fila',
      remove: 'Quitar fila',
      add: 'Agregar',
      empty: 'Sin filas todavía.',
      description: 'Descripción',
    },
    pathMenu: {
      title: 'Path variable',
      create: '+ Crear',
      usedIn: (endpoint: string) => `usada en ${endpoint}`,
      usedInMany: (count: number) => `usada en ${count} endpoints de esta colección`,
      hint: 'Escribe : al inicio de un segmento. Al crearla, aparece abajo la tabla de path variables.',
    },
    params: {
      query: 'Query params',
      path: 'Path variables',
      name: 'Nombre',
      value: 'Valor',
      description: 'Descripción',
      valueOf: (name: string) => `Valor de :${name}`,
      descriptionOf: (name: string) => `Descripción de :${name}`,
      valueRequired: 'Valor requerido',
      missingValue: 'Falta el valor: la petición no se puede enviar.',
      pathSummary: (count: number) =>
        `${count} · solo de este endpoint, en el orden en que aparecen en la URL`,
      pathHint:
        'El valor puede ser fijo o usar una variable de colección o ambiente. Si quitas la variable de la URL, su fila desaparece.',
      noPathParams:
        'Este endpoint no tiene path variables. La tabla aparecerá cuando agregues una en la URL.',
    },
    body: {
      type: 'Tipo de body',
      none: 'Ninguno',
      json: 'JSON',
      text: 'Texto',
      urlencoded: 'x-www-form-urlencoded',
      form: 'form-data',
      noneMessage: 'Esta petición no envía body.',
      content: 'Contenido del body',
      formTextOnly:
        'Por ahora form-data admite solo campos de texto; los archivos llegan más adelante.',
    },
    auth: {
      type: 'Tipo de autenticación',
      inherit: 'Heredar',
      none: 'Ninguna',
      bearer: 'Bearer',
      basic: 'Basic',
      apikey: 'API Key',
      oauth2: 'OAuth 2.0 (client credentials)',
      inheritedFrom: (source: string) => `Se usa la auth de ${source}.`,
      sourceEndpoint: 'este endpoint',
      sourceEnvironment: 'el ambiente activo',
      sourceCollection: 'la colección',
      effectiveType: (type: string) => `Tipo efectivo: ${type}.`,
      noneMessage: 'Esta petición no usa autenticación.',
      token: 'Token',
      username: 'Usuario',
      password: 'Contraseña',
      keyName: 'Nombre',
      keyValue: 'Valor',
      addTo: 'Enviar en',
      header: 'Header',
      query: 'Query',
      tokenUrl: 'URL del token',
      clientId: 'Client ID',
      clientSecret: 'Client secret',
      scope: 'Scope',
      secretsHint: 'Se recomienda usar variables secretas para tokens y contraseñas.',
    },
    variable: {
      missing: (name: string) => `«${name}» no está definida`,
      notDefined: 'no está definida',
      missingBody: (environment: string | null) =>
        `No existe en la colección${environment ? `, en el ambiente ${environment}` : ''} ni en tus personalizadas. La petición no se podrá enviar.`,
      create: '+ Crear variable…',
      useExisting: 'Usar una existente',
      hidden: 'valor oculto',
      sources: {
        custom: 'variable personal',
        environment: 'ambiente activo',
        collection: 'colección',
        dynamic: 'variable dinámica',
      },
      resolved: (value: string, source: string) => `${value} — ${source}`,
      from: 'De:',
      kinds: {
        custom: 'personalizada',
        environment: 'ambiente',
        collection: 'colección',
        dynamic: 'dinámica',
      },
      overridesEnvironment: (name: string) => `Sobrescribe la variable del ambiente ${name}`,
      overridesCollection: 'Sobrescribe la variable de la colección',
      protectedMask: '🔒 ••••••••',
      protectedValue: (source: string) => `🔒 •••••••• — Protegida · ${source}`,
    },
  },
  response: {
    send: 'Enviar',
    cancel: 'Cancelar envío',
    resize: 'Cambiar el tamaño del panel de respuesta',
    panel: 'Respuesta',
    idleView: {
      title: 'Todavía no enviaste esta petición',
      hint: 'Pulsa Enviar o Ctrl+Enter. La respuesta aparecerá aquí.',
      environment: (name: string) => `Ambiente: ${name}`,
      auth: (auth: string) => `Auth heredada: ${auth}`,
      timeout: (seconds: number) =>
        seconds > 0 ? `Tiempo límite: ${seconds} s` : 'Sin tiempo límite',
    },
    sendingView: {
      title: 'Esperando respuesta…',
      resolve: (host: string) => `Resolver ${host}`,
      steps: {
        dns: 'Resolver el nombre',
        connect: 'Conectar',
        wait: 'Esperar respuesta del servidor',
        download: 'Descargar',
      },
      hint: 'Puedes seguir editando; si vuelves a enviar se cancela esta petición. Esc cancela.',
    },
    advice: {
      panel: 'Ayuda con este error',
      retry: 'Reintentar',
      stop: (seconds: number) => `Cancelar (reenvío en ${seconds} s)`,
      rejected: {
        title: 'El servidor rechazó los datos enviados',
        fields: (fields: string[], container: string) =>
          `Moray encontró ${fields.length === 1 ? '1 campo' : `${fields.length} campos`} en ${container}: ${fields.join(', ')}.`,
        body: 'Revisa el Body.',
        tests: 'Los tests que fallaron están en la pestaña Tests.',
        goToBody: 'Ir al Body',
        seeTests: 'Ver tests',
      },
      unauthorized: {
        expired: 'Tu token parece haber vencido',
        rejected: 'El servidor no aceptó las credenciales',
        from: (auth: string, source: 'endpoint' | 'environment' | 'collection' | null) => {
          const origins = {
            endpoint: 'del endpoint',
            environment: 'del ambiente',
            collection: 'de la colección',
          };
          return source ? `${auth} (${origins[source]})` : auth;
        },
        auth: (auth: string) => `Se envió la auth ${auth}.`,
        noAuth: 'La petición se envió sin auth.',
        source: (variable: string, endpoint: string) =>
          `{{${variable}}} lo guarda el script de ${endpoint}.`,
        runIt: 'Ejecuta ese endpoint y vuelve a enviar esta petición.',
        run: (endpoint: string) => `Ejecutar «${endpoint}» y reenviar`,
        seeAuth: 'Ver auth',
      },
      notFound: {
        title: (environment: string | null) =>
          environment ? `El recurso no existe en ${environment}` : 'El recurso no existe',
        url: (url: string) => `URL final: ${url}`,
        typedId: 'El id viene escrito a mano en la URL. ¿Lo creaste en otro ambiente?',
        compare: 'Si la ruta es la equivocada, compárala con la pestaña Enviada.',
        seeSent: 'Ver petición enviada',
        tryIn: (environment: string) => `Probar en ${environment}`,
      },
      rateLimited: {
        title: 'Llegaste al límite de peticiones',
        limit: (limit: number) => `El servidor permite ${limit} por ventana (X-RateLimit-Limit).`,
        wait: (seconds: number) => `Pide esperar ${seconds} s (Retry-After).`,
        unknownWait: 'No indica cuánto esperar.',
        resendIn: (seconds: number) => `Reenviar en ${seconds} s`,
      },
      serverError: {
        title: 'Falló el servidor, no tu petición',
        trace: (frame: string) => `El cuerpo trae una traza de Java: el error ocurrió en ${frame}.`,
        report: (id: string) => `Para reportarlo usa el id de la respuesta: ${id}.`,
        copyId: 'Copiar id',
        copyExchange: 'Copiar petición y respuesta',
      },
      unavailable: {
        title: (environment: string | null) =>
          environment
            ? `El servicio de ${environment} no está disponible`
            : 'El servicio no está disponible',
        gateway: (name: string) =>
          `Respondió el balanceador (${name}), no la API: suele pasar durante un despliegue o si el servicio está reiniciando.`,
        proxy: 'El servicio detrás del proxy no respondió.',
        later: 'Vuelve a intentarlo en unos segundos.',
        keepTrying: (seconds: number) => `Reintentar cada ${seconds} s`,
      },
    },
    noResponse: {
      badge: 'Sin respuesta',
      noStatus: 'sin código HTTP',
      retry: 'Reintentar',
      timeout: {
        title: (seconds: number) => `No hubo respuesta en ${seconds} s`,
        connected: 'El servidor aceptó la conexión pero no respondió a tiempo.',
        unreached: 'No se llegó a conectar con el servidor a tiempo.',
        limit: 'El límite de espera se cambia en Ajustes.',
        waitLonger: 'Esperar hasta 2 min y reintentar',
        changeLimit: 'Cambiar límite',
      },
      refused: {
        title: (host: string) => `No se pudo conectar a ${host}`,
        detail:
          'Nada está escuchando en ese puerto (conexión rechazada). ¿Está levantado tu servicio?',
        environment: (name: string) =>
          `El ambiente activo es ${name}; si querías probar en otro, cámbialo arriba.`,
        switchTo: (name: string) => `Cambiar a ${name}`,
      },
      dns: {
        title: (host: string) => `No se encontró ${host}`,
        detail: (environment: string | null) =>
          environment
            ? `El nombre no se pudo resolver. Puede faltar la VPN o haber un error en la URL base del ambiente ${environment}.`
            : 'El nombre no se pudo resolver. Puede faltar la VPN o haber un error en la URL.',
        edit: (environment: string) => `Editar ambiente ${environment}`,
      },
      certificate: {
        title: (host: string) => `El certificado de ${host} no es de confianza`,
        detail: 'Es autofirmado, venció o lo emitió una entidad que este equipo no conoce.',
        internal: (environment: string) =>
          `Si es un servidor interno de pruebas, puedes confiar en él solo para el ambiente ${environment}. Nunca para producción.`,
        noEnvironment: 'Para confiar en un servidor interno de pruebas, elige primero un ambiente.',
      },
      other: (host: string) => `Falló la conexión con ${host}`,
    },
    trust: {
      action: (environment: string) => `Confiar solo en ${environment}`,
      title: 'Confiar en este certificado',
      warning: (host: string, environment: string) =>
        `Moray dejará de verificar el certificado de ${host} en el ambiente ${environment}. Alguien en la red podría hacerse pasar por ese servidor y leer lo que envíes. Hazlo solo con servidores de pruebas que conozcas.`,
      confirm: 'Confiar',
    },
    cancelledView: {
      badge: 'Cancelada',
      title: (elapsed: string) => `Cancelaste la petición a los ${elapsed}`,
      detail:
        'No se recibió respuesta. Si el servidor alcanzó a procesarla, el cambio pudo aplicarse igual.',
      resend: 'Enviar de nuevo',
      restore: (status: number, age: { unit: 'seconds' | 'minutes' | 'hours'; value: number }) => {
        const units = { seconds: 's', minutes: 'min', hours: 'h' };
        return `Ver última respuesta (${status}, hace ${age.value} ${units[age.unit]})`;
      },
    },
    status: (code: number, text: string) => (text ? `${code} ${text}` : String(code)),
    tabs: {
      body: 'Cuerpo',
      headers: 'Headers',
      tests: 'Tests',
      console: 'Consola',
      sent: 'Enviada',
      timings: 'Tiempos',
    },
    slow: 'lenta: más de 1 s',
    redirect: {
      status: (code: number) => `${code} Redirección`,
      after: (count: number) =>
        count === 1 ? 'tras 1 redirección' : `tras ${count} redirecciones`,
    },
    timings: {
      phases: { dns: 'DNS', connect: 'Conexión', wait: 'Espera (TTFB)', download: 'Descarga' },
      total: 'Total',
      server: (address: string) => `Servidor: ${address}`,
    },
    tabsLabel: 'Secciones de la respuesta',
    body: {
      modes: 'Vista del cuerpo',
      formatted: 'Bonito',
      raw: 'Crudo',
      preview: 'Vista',
      text: 'Texto',
      find: 'Buscar',
      search: 'Buscar en el cuerpo',
      matches: (count: number) => (count === 1 ? '1 coincidencia' : `${count} coincidencias`),
      copy: 'Copiar',
      copied: 'Cuerpo copiado',
      copyFailed: 'No se pudo copiar al portapapeles. Inténtalo de nuevo.',
      empty: 'Respuesta sin cuerpo',
      emptySuccess:
        'El servidor confirmó la operación y no devolvió contenido. Revisa Headers si esperabas algo más.',
      emptyOther: 'El servidor no devolvió contenido. Revisa Headers para ver por qué.',
      truncated: (size: string) =>
        `Respuesta de ${size}: se muestra solo el principio para no trabar el editor.`,
      showAll: 'Ver completa',
      save: 'Guardar en archivo',
      open: 'Abrir',
      saved: (path: string) => `Guardado en ${path}`,
      saveFailed:
        'No se pudo guardar el archivo. Revisa la carpeta Descargas e inténtalo de nuevo.',
      binary: 'Contenido binario: no se puede mostrar como texto.',
      unknownType: 'tipo desconocido',
    },
    headersEmpty: 'La respuesta no trae headers.',
    sent: {
      headers: 'Headers enviados',
      body: 'Body enviado',
      noBody: 'Sin body.',
      copyCurl: 'Copiar cURL',
      curlCopied: 'cURL copiado',
      curlCopyFailed:
        'No se pudo copiar al portapapeles. Revisa los permisos e inténtalo de nuevo.',
      copyWithValues: 'Copiar con valores',
      protectedNote: '(usa una variable protegida)',
      copyWithValuesNeedsUnlock:
        'Para copiar con los valores protegidos primero debes desbloquear la bóveda.',
      hiddenValuesNote: 'Los valores protegidos se muestran como ••••.',
    },
    notices: {
      relativeUrl:
        'Este endpoint usa una ruta relativa y el ambiente activo no tiene URL base. Elige otro ambiente o escribe la URL completa.',
      timeout:
        'La petición superó el tiempo máximo de espera. Revisa que el servidor responda y vuelve a intentarlo.',
      cancelled: 'Cancelaste la petición.',
      network: (message: string) =>
        `No se pudo conectar con el servidor: ${message}. Revisa la URL y tu conexión, y vuelve a intentarlo.`,
      invalidRequest: (message: string) =>
        `La petición no es válida: ${message}. Corrígela e inténtalo de nuevo.`,
      fileUnavailable: (path: string) =>
        `No se encontró el archivo «${path}» en este equipo. Vuelve a elegirlo o quita el campo.`,
      oauth2: (message: string) =>
        `No se pudo obtener el token OAuth 2.0: ${message} Revisa la URL del token y las credenciales.`,
      missingPathParams: (names: string[]) =>
        `Falta el valor de ${names.map((name) => `:${name}`).join(', ')}. Complétalo en la pestaña Params.`,
      unresolved: (names: string[]) =>
        `No se envió la petición. Variables sin definir: ${names.join(', ')}. Créalas o quítalas y vuelve a enviar.`,
      vaultNotOpen:
        'La petición usa variables protegidas y la bóveda no está abierta en este equipo. Ingresa tu clave maestra e inténtalo de nuevo.',
      protectedValueMissing:
        'Una variable protegida no tiene valor en este equipo. Define su valor en el panel de variables y vuelve a enviar.',
      scriptFailed: (message: string) =>
        `El pre-script falló: ${message} La petición no se envió; corrige el script e inténtalo de nuevo.`,
      protectedValueUnreadable:
        'No se pudo leer una variable protegida: el valor está dañado o la bóveda es otra. Vuelve a definir su valor.',
    },
  },
  rail: {
    label: 'Paneles de la colección',
    share: 'Compartir',
  },
  environments: {
    label: 'Ambiente',
    selectorLabel: 'Ambiente activo',
    none: 'Sin ambiente',
    noEnvironments: 'Sin ambientes',
    createFirst: 'Crear ambiente',
    menuTitle: (collection: string) => `Ambientes de ${collection}`,
    noneUrl: 'Sin URL base: cada endpoint usa su URL completa',
    menuEmpty: 'Esta colección todavía no tiene ambientes.',
    newItem: '+ Nuevo ambiente…',
    manage: 'Administrar ambientes…',
    menuNote:
      'Se recuerda para esta colección. Las variables del ambiente tapan a las de la colección.',
    hint: {
      text: 'Esta colección no tiene ambientes, así que la URL se guarda completa. Con un ambiente cada endpoint guarda solo la ruta y cambias de servidor con un clic.',
      create: '+ Crear ambiente',
      dismiss: 'Ocultar aviso',
    },
    form: {
      title: 'Nuevo ambiente',
      inCollection: (collection: string) => `en ${collection}`,
      firstNote:
        'Es el primer ambiente de la colección. Puedes crear **local** y **prod** después desde el mismo selector.',
      namePlaceholder: 'staging',
      nameTaken: 'Ya existe un ambiente con ese nombre.',
      color: 'Color',
      colors: { ocre: 'Ocre', salvia: 'Salvia', siena: 'Siena', ultramar: 'Ultramar' },
      baseUrlOptional: 'URL base (opcional)',
      baseUrlExample: 'Los endpoints guardan solo la ruta. Ejemplo:',
      examplePath: '/payments',
      initialVariables: 'Variables iniciales',
      startEmpty: 'Empezar vacío',
      startEmptyHint: 'Sin variables propias: se usan las de la colección.',
      copyNames: (source: string) => `Copiar los nombres de ${source}`,
      copyNamesHint: (count: number) =>
        count === 1
          ? '1 variable sin valor, lista para completar.'
          : `${count} variables sin valor, listas para completar.`,
      copyValues: (source: string) => `Copiar nombres y valores de ${source}`,
      copyValuesHint: 'Útil si los dos servidores comparten datos de prueba.',
      secretsNote: 'Las variables secretas y protegidas nunca se copian con valor: quedan vacías.',
      rebase: (count: number) =>
        count === 1
          ? 'Guardar solo la ruta en **1 endpoint** cuya URL empieza con esta URL base'
          : `Guardar solo la ruta en los **${count} endpoints** cuya URL empieza con esta URL base`,
      rebaseKept: (count: number, origin: string | null) =>
        count === 1
          ? `El otro 1${origin ? ` (${origin}/…)` : ''} mantiene su URL completa.`
          : `Los otros ${count}${origin ? ` (${origin}/…)` : ''} mantienen su URL completa.`,
      activate: 'Activarlo en esta colección al crearlo',
      submit: 'Crear ambiente',
      createFailed:
        'No se pudo crear el ambiente. Vuelve a intentarlo; si continúa, reinicia la app.',
    },
    panelTitle: 'Ambientes',
    windowTitle: (collection: string) => `Ambientes — ${collection}`,
    list: 'Ambientes de la colección',
    collectionEntry: 'Colección',
    add: '+ Nuevo ambiente',
    moveUp: 'Subir ambiente',
    moveDown: 'Bajar ambiente',
    name: 'Nombre',
    baseUrlHint:
      'Con URL base, los endpoints guardan solo la ruta (/payments). Sin ella, cada endpoint guarda su URL completa.',
    baseUrlPlaceholder: 'https://qa.api.empresa.com/v1',
    auth: 'Auth',
    inheritFromCollection: (type: string) => `Heredar de la colección (${type})`,
    collectionAuthHint: 'Autenticación por defecto de los endpoints de esta colección.',
    variables: 'Variables del ambiente',
    addVariable: '+ Variable',
    noVariables: 'Este ambiente no tiene variables propias: se usan las de la colección.',
    overrides: (names: string, count: number, environment: string) =>
      count === 1
        ? `La variable ${names} sobrescribe la de la colección cuando **${environment}** está activo.`
        : `Las variables ${names} sobrescriben las de la colección cuando **${environment}** está activo.`,
    delete: 'Eliminar ambiente',
    deleteTitle: 'Eliminar ambiente',
    deleteMessage: (name: string) =>
      `Se eliminará el ambiente «${name}» con sus variables. Esta acción no se puede deshacer desde la app.`,
  },
  customVariables: {
    open: 'Variables personalizadas',
    title: 'Variables personalizadas',
    intro: 'Son solo tuyas: nadie más las ve, aunque apunten a colecciones compartidas.',
    empty: 'Aún no tienes variables personalizadas.',
    aside: 'Valen para las colecciones y ambientes que elijas',
    precedence:
      'Precedencia: personalizada (colección + ambiente › colección › todas) › ambiente › colección.',
    add: '+ Nueva',
    secretTag: 'secreta',
    newTitle: 'Nueva variable personalizada',
    editing: (name: string) => `Editar ${name}`,
    wholeCollection: '(toda la colección)',
    noEnvironments: '(sin ambientes)',
    targets: 'Destinos',
    targetAll: 'Todas las colecciones',
    unknownCollection: 'Colección eliminada',
    unknownEnvironment: 'Ambiente eliminado',
    inactive: 'inactivo',
    inactiveHint:
      'Este destino ya no existe o no está disponible; se conserva pero no tiene efecto.',
    noTargets: 'Elige al menos un destino.',
    conflict: (key: string, target: string) =>
      `Ya existe la personalizada «${key}» para ${target}. Edita esa o cambia el destino.`,
    overridesTitle: (count: number) =>
      count === 1 ? 'Sobrescribe 1 variable' : `Sobrescribe ${count} variables`,
    overridesCollection: (key: string, collection: string) =>
      `${key} de la colección ${collection}`,
    overridesEnvironment: (key: string, environment: string, collection: string) =>
      `${key} del ambiente ${environment} en ${collection}`,
    deleteTitle: 'Eliminar variable personalizada',
    deleteMessage: (key: string) => `Se eliminará la variable personalizada «${key}».`,
    columns: { name: 'Nombre', value: 'Valor', targets: 'Destinos' },
  },
  variables: {
    panelTitle: (collection: string) => `Variables — ${collection}`,
    precedence: 'Precedencia: personalizada › ambiente › colección',
    groups: { collection: 'Colección', environments: 'Ambientes', personal: 'Solo tú' },
    collectionScope: 'Variables de colección',
    personalScope: 'Personalizadas',
    active: '· activo',
    effectiveValues: 'Ver valores efectivos',
    backToList: 'Volver a las variables',
    environmentTitle: (name: string) => `Ambiente ${name}`,
    baseUrl: (url: string) => `URL base: ${url}`,
    noBaseUrl: 'Sin URL base',
    collectionSubtitle: 'Valen con cualquier ambiente.',
    searchLabel: 'Buscar variable',
    searchPlaceholder: 'Buscar…',
    noMatches: 'Ninguna variable coincide con la búsqueda.',
    columns: {
      active: 'Activa',
      name: 'Nombre',
      value: 'Valor',
      type: 'Tipo',
      actions: 'Acciones',
    },
    types: { normal: 'Normal', secret: 'Secreta', protected: 'Protegida' },
    moreActions: (name: string) => `Más acciones: ${name}`,
    shadowedByEnvironment: (environment: string) => `Tapada por el ambiente ${environment}`,
    shadowedByCustom: (location: string) => `Tapada por tu personalizada en ${location}`,
    footnote:
      'Los valores secretos se ocultan en pantalla; los protegidos además se cifran con tu clave maestra.',
    lockedBanner: (count: number) =>
      count === 1
        ? '1 variable protegida bloqueada. Se usa al enviar sin mostrar su valor.'
        : `${count} variables protegidas bloqueadas. Se usan al enviar sin mostrar su valor.`,
    unlockToSee: 'Desbloquear para ver',
    unlockedBanner: 'Protegidas desbloqueadas · se bloquean en',
    lockNow: 'Bloquear ahora',
    copy: 'Copiar',
    emptyState: {
      environment: 'Aún no hay variables en este ambiente',
      collection: 'Aún no hay variables de colección',
      body: 'Las variables evitan repetir valores como tokens o IDs. Úsalas en cualquier campo escribiendo {{nombre}}.',
      levels: {
        collection: { title: 'Colección', body: 'Valen con cualquier ambiente.' },
        environment: {
          title: 'Ambiente',
          body: 'Solo cuando este ambiente está activo. Tapan a las de colección.',
        },
        personal: {
          title: 'Personalizadas',
          body: 'Tuyas, para varias colecciones. Tienen la prioridad más alta.',
        },
      },
      importPostman: 'Importar de Postman',
      importFile: 'Archivo de Postman',
      importHint: 'Trae solo los nombres: los valores quedan vacíos para que los completes.',
      importFailed:
        'No se pudo leer el archivo. Elige un entorno o una colección exportados de Postman.',
      importNothing: 'El archivo no trae variables nuevas para este alcance.',
      tip: 'Consejo: si escribes una variable que no existe, pasa el mouse sobre ella para crearla ahí mismo.',
    },
    summary: {
      name: 'Nombre',
      collection: 'Colección',
      environment: 'Ambiente activo',
      custom: 'Personalizada',
      effective: 'Valor efectivo',
      empty: 'Todavía no hay variables definidas ni usadas en esta colección.',
      noEnvironment: 'Sin ambiente activo: la columna de ambiente queda vacía.',
      status: {
        ok: 'En uso',
        shadowed: 'Tapada',
        undefined: 'Sin definir',
        disabled: 'Deshabilitada',
      },
      statusHint: {
        shadowed: 'Otro nivel la sobrescribe: se usa el valor efectivo.',
        undefined: 'Algún endpoint la usa pero no está definida.',
      },
    },
    add: '+ Nueva variable',
    edit: 'Editar',
    newTitle: 'Nueva variable',
    editTitle: 'Editar variable',
    key: 'Nombre',
    value: 'Valor',
    secret: 'Secreta',
    protected: 'Protegida',
    enabled: 'Habilitada',
    reveal: 'Mostrar',
    hide: 'Ocultar',
    masked: '••••••••',
    nameHint: 'Letras, números, _ . -; empieza con letra o _.',
    definedIn: 'Dónde se define',
    levelCards: {
      collection: { title: 'Colección', description: 'Con cualquier ambiente.' },
      environment: {
        title: 'Ambiente',
        description: 'Solo cuando el ambiente elegido está activo.',
      },
      personal: {
        title: 'Personalizada',
        description: 'Solo tú, en las colecciones o ambientes que elijas.',
      },
    },
    environment: 'Ambiente',
    activeOption: (name: string) => `${name} (activo)`,
    type: 'Tipo',
    kindCards: {
      normal: { title: 'Normal', description: 'Visible en pantalla y en cURL.' },
      secret: { title: 'Secreta', description: 'Oculto en pantalla y en cURL.' },
      protected: {
        title: 'Protegida',
        description: 'Cifrada; para verla pide Windows Hello o tu clave maestra.',
      },
    },
    protectedNote:
      'Se cifrará con tu clave maestra antes de sincronizarse. Los scripts no pueden leerla.',
    activeLabel: 'Activa',
    create: 'Crear variable',
    createTitle: 'Crear variable',
    createAndApply: 'Crear y aplicar',
    usedIn: (endpoint: string, place: string) =>
      `se usa en ${endpoint} › ${place} y todavía no existe.`,
    places: { url: 'URL', params: 'Params', headers: 'Headers', body: 'Body', auth: 'Auth' },
    alsoCreateIn: (names: string) => `Crear también en ${names} con valor vacío`,
    preview: 'Vista previa: la URL quedará',
    nameInvalid:
      'El nombre debe empezar con una letra o «_» y usar solo letras, números, «.», «-» y «_».',
    nameDuplicate: 'Ya existe una variable con ese nombre en este alcance.',
    warningsTitle: 'Ten en cuenta antes de guardar',
    saveAnyway: 'Guardar de todos modos',
    deleteTitle: 'Eliminar variable',
    deleteMessage: (key: string) => `Se eliminará la variable «${key}».`,
    warnings: {
      overriddenByEnvironments: (names: string[]) =>
        `Los ambientes ${names.map((name) => `«${name}»`).join(', ')} la sobrescriben: allí no tendrá efecto.`,
      overridesCollectionVariable: (key: string, environmentName: string) =>
        `Ya existe «${key}» como variable de colección: con «${environmentName}» activo, esta la sobrescribirá.`,
      overriddenByCustom: (key: string) =>
        `Tu variable personalizada «${key}» la sobrescribe en esta colección.`,
      overridesExisting: (count: number) =>
        count === 1
          ? 'Sobrescribe 1 variable existente.'
          : `Sobrescribe ${count} variables existentes.`,
    },
  },
  auth: {
    signInTitle: 'Inicia sesión',
    signUpTitle: 'Crea tu cuenta',
    resetTitle: 'Recupera tu contraseña',
    newPasswordTitle: 'Elige una contraseña nueva',
    name: 'Nombre',
    email: 'Email',
    password: 'Contraseña',
    newPassword: 'Contraseña nueva',
    signIn: 'Iniciar sesión',
    signUp: 'Crear cuenta',
    sendResetLink: 'Enviar enlace',
    saveNewPassword: 'Guardar contraseña',
    withGoogle: 'Continuar con Google',
    withGithub: 'Continuar con GitHub',
    signUpWithGoogle: 'Registrarse con Google',
    signUpWithGithub: 'Registrarse con GitHub',
    or: 'o con tu email',
    forgotPassword: '¿La olvidaste?',
    noAccount: '¿No tienes cuenta?',
    goToSignUp: 'Crear cuenta',
    haveAccount: '¿Ya tienes cuenta?',
    goToSignIn: 'Inicia sesión',
    signInSubtitle: 'Tus colecciones te esperan donde las dejaste.',
    signUpSubtitle: 'Tus colecciones te acompañarán en cualquier equipo.',
    resetSubtitle: 'Te enviaremos un enlace para elegir una contraseña nueva.',
    passwordHint: (min: number) => `Mínimo ${min} caracteres.`,
    strength: [
      'Fortaleza: insuficiente',
      'Fortaleza: baja',
      'Fortaleza: media',
      'Fortaleza: buena',
      'Fortaleza: alta',
    ],
    acceptTerms: 'Acepto los términos y la política de privacidad',
    confirmationNote: 'Te enviaremos un enlace para confirmar tu email.',
    offlineNote: 'Sin conexión: podrás seguir trabajando con los datos de tu última sesión.',
    tagline: 'Un laboratorio para tus APIs',
    taglineBody:
      'Cada colección con su propio clima: ambientes, variables y endpoints listos para probar, en cualquier equipo.',
    backToSignIn: 'Volver a iniciar sesión',
    working: 'Un momento…',
    reauthenticate:
      'Tu sesión ya no es válida. Inicia sesión otra vez: tus datos locales y cambios pendientes se conservan.',
    oauthOpened: 'Terminaremos el acceso en tu navegador. Cuando acabes, vuelve a Moray.',
    confirmationSent: (email: string) =>
      `Te enviamos un enlace de confirmación a ${email}. Ábrelo para activar tu cuenta y vuelve a Moray.`,
    resetSent: (email: string) =>
      `Si ${email} tiene una cuenta, recibirás un enlace para elegir una contraseña nueva.`,
    problems: {
      nameRequired: 'Escribe tu nombre para crear la cuenta.',
      termsRequired: 'Acepta los términos y la política de privacidad para continuar.',
      emailInvalid: 'Escribe un correo válido, por ejemplo nombre@dominio.com.',
      passwordTooShort: (min: number) => `La contraseña debe tener al menos ${min} caracteres.`,
    },
    errors: {
      'invalid-credentials': 'Correo o contraseña incorrectos. Revísalos e inténtalo de nuevo.',
      'email-not-confirmed':
        'Aún no confirmas tu correo. Abre el enlace que te enviamos y vuelve a intentarlo.',
      'already-registered':
        'Ya existe una cuenta con ese correo. Inicia sesión o recupera tu contraseña.',
      'weak-password': 'La contraseña es demasiado débil. Usa una más larga y variada.',
      'rate-limited': 'Hiciste muchos intentos seguidos. Espera unos minutos y vuelve a probar.',
      network: 'No hay conexión con el servidor. Revisa tu red e inténtalo de nuevo.',
      unknown: 'No se pudo completar la operación. Inténtalo de nuevo en unos minutos.',
    },
    linkError: (detail: string) => `El enlace no funcionó: ${detail}`,
    dismiss: 'Descartar aviso',
    account: {
      menu: 'Cuenta',
      offline: 'Sin conexión',
      offlineHint: 'Trabajas con tus datos locales. Se reconectará solo cuando vuelva la red.',
      signOut: 'Cerrar sesión',
      signOutTitle: 'Cerrar sesión',
      signOutMessage: 'Tus datos locales se conservan en este equipo para cuando vuelvas a entrar.',
      deleteLocalData: 'Borrar también los datos locales de este equipo',
      deleteLocalDataWarning:
        'Se eliminarán las colecciones y borradores guardados solo en este equipo. No se puede deshacer.',
      signOutFailed: 'No se pudo cerrar la sesión. Inténtalo de nuevo.',
      unsyncedWarning: (count: number) =>
        `Tienes ${count === 1 ? '1 cambio' : `${count} cambios`} sin sincronizar. Se enviarán la próxima vez que entres en este equipo; si borras los datos locales, se perderán.`,
    },
  },
  sync: {
    open: 'Estado de sincronización',
    indicator: {
      synced: 'Sincronizado',
      syncing: 'Sincronizando…',
      pending: 'Cambios pendientes',
      offline: 'Sin conexión',
      conflict: 'Conflicto por resolver',
      error: 'Error de sincronización',
    },
    pendingCount: (count: number) =>
      count === 1 ? '1 cambio pendiente' : `${count} cambios pendientes`,
    dialogTitle: 'Sincronización',
    lastSynced: (when: string) => `Última sincronización: ${when}`,
    neverSynced: 'Aún no se ha sincronizado en esta sesión.',
    syncNow: 'Sincronizar ahora',
    offlineHint: 'Tus cambios se guardan en este equipo y se enviarán al recuperar la conexión.',
    errors: {
      unauthorized:
        'Tu sesión no sirve para sincronizar. Cierra sesión e inicia otra vez; tus cambios locales se conservan.',
      server:
        'El servidor rechazó la sincronización. Se reintentará sola; si persiste, revisa tu conexión.',
    },
    conflictsTitle: 'Conflictos por resolver',
    noticesTitle: 'Avisos recientes',
    allClear: 'Todo en orden.',
    resolve: 'Resolver',
    viewMine: 'Ver mi versión',
    dismiss: 'Descartar',
    kinds: {
      collections: 'colección',
      folders: 'carpeta',
      environments: 'ambiente',
      endpoints: 'endpoint',
      variables: 'variable',
      custom_variables: 'variable personalizada',
      custom_variable_targets: 'destino de variable',
      user_secret_values: 'secreto de variable',
    },
    reasons: {
      'edited-on-server': (kind: string, name: string) =>
        `«${name}» (${kind}) también cambió en el servidor mientras lo editabas.`,
      'deleted-on-server': (kind: string, name: string) =>
        `«${name}» (${kind}) se eliminó en el servidor, pero tú lo habías editado.`,
      'server-won': (kind: string, name: string) =>
        `«${name}» (${kind}) cambió en otro equipo: se aplicó la versión del servidor.`,
      forbidden: (kind: string, name: string) =>
        `No tienes permiso para modificar «${name}» (${kind}): se revirtió tu cambio.`,
    },
    conflict: {
      title: 'Conflicto',
      field: 'Campo',
      mine: 'Mi versión',
      server: 'Servidor',
      keepMine: 'Usar la mía',
      restoreMine: 'Restaurar la mía',
      useServer: 'Usar la del servidor',
      saveCopy: 'Guardar la mía como copia',
      copyName: (name: string) => `${name} (copia)`,
      noDifferences: 'Las dos versiones solo difieren en datos internos.',
      deletedOnServer: 'Eliminado en el servidor',
      resolveFailed: 'No se pudo resolver el conflicto. Inténtalo de nuevo.',
    },
    fields: {
      name: 'Nombre',
      description: 'Descripción',
      method: 'Método',
      url: 'URL',
      params: 'Parámetros',
      headers: 'Cabeceras',
      body: 'Cuerpo',
      auth: 'Autenticación',
      pre_script: 'Script previo',
      post_script: 'Script posterior',
      sort_order: 'Orden',
      folder_id: 'Carpeta',
      parent_id: 'Carpeta superior',
      base_url: 'URL base',
      key: 'Clave',
      value: 'Valor',
      enabled: 'Activa',
      is_secret: 'Secreta',
      is_protected: 'Protegida',
      kind: 'Tipo',
    },
  },
  vault: {
    alreadyExists: 'Ya existe una bóveda en esta cuenta. Ábrela con tu clave maestra.',
    biometricUnlockReason: 'Desbloquear las variables protegidas de Moray',
    biometricEnableReason: 'Activar la verificación del equipo para las variables protegidas',
    protectedLabel: 'Protegida',
    protectedHint:
      'El valor se cifra en este equipo y es solo tuyo: nunca se comparte ni sale en claro.',
    lockedValue: '🔒 ••••••',
    unlockValue: 'Desbloquear',
    lockedOnThisComputer: 'Bloqueada en este equipo',
    noValueOnThisComputer: 'Define tu valor',
    valueUnavailable: 'No se pudo leer el valor.',
    wizard: {
      title: 'Activar variables protegidas',
      step: (current: number) => `Paso ${current} de 2`,
      continue: 'Continuar',
      finish: 'Finalizar',
      strength: {
        0: 'Fortaleza: sin clave',
        1: 'Fortaleza: baja',
        2: 'Fortaleza: media',
        3: 'Fortaleza: alta',
        4: 'Fortaleza: muy alta',
      },
    },
    setup: {
      title: 'Crea tu clave maestra',
      intro:
        'Con ella se cifran tus variables protegidas antes de salir de este equipo. La necesitarás en cada equipo nuevo y como respaldo de Windows Hello.',
      masterKey: 'Clave maestra',
      confirm: 'Confirmar clave maestra',
      create: 'Crear bóveda',
      matches: 'Las dos claves coinciden',
      minLength: (length: number) => `Al menos ${length} caracteres`,
      warning:
        'No guardamos tu clave maestra. Si la olvidas y pierdes el código de recuperación, tus valores protegidos no se podrán recuperar.',
    },
    recoveryCode: {
      title: 'Guarda tu código de recuperación',
      body: 'Si olvidas la clave maestra, este código te permite crear una nueva. Solo lo verás ahora.',
      copy: 'Copiar',
      download: 'Descargar .txt',
      copied: 'Código copiado',
      confirm: 'Guardé el código en un lugar seguro, fuera de este equipo',
      useBiometric: 'Usar Windows Hello en este equipo',
      biometricHint: 'Desbloquea con huella, rostro o PIN en lugar de escribir la clave maestra.',
      activate: 'Activar',
      renewedTitle: 'Nuevo código de recuperación',
      keepUnlocked: 'Mantener desbloqueado durante',
      minutes: (count: number) => (count === 1 ? '1 minuto' : `${count} minutos`),
    },
    unlock: {
      unlockTitle: 'Desbloquear variables protegidas',
      openTitle: 'Abrir tu bóveda en este equipo',
      forView: 'Para ver',
      masterKey: 'Clave maestra',
      or: 'o con tu clave maestra',
      submit: 'Desbloquear',
      biometric: 'Usar Windows Hello',
      waitingBiometric: 'Esperando a Windows Hello…',
      forgot: '¿Olvidaste la clave?',
      visibleFor: (minutes: number) =>
        `Quedarán visibles ${minutes === 1 ? '1 minuto' : `${minutes} minutos`}`,
      changeInSettings: 'Cambiar en Ajustes',
    },
    newDevice: {
      heading: 'Este equipo todavía no tiene acceso',
      body: (count: number) =>
        `Tus colecciones ya se sincronizaron, pero ${
          count === 1
            ? 'tu variable protegida llega cifrada'
            : `tus ${count} variables protegidas llegan cifradas`
        }. Escribe tu clave maestra una vez para poder usarlas aquí.`,
      connectedAs: (email: string) => `Conectado como ${email}`,
      biometricHint: 'Después solo tendrás que verificarte en este equipo.',
      meanwhile: 'Mientras tanto puedes enviar peticiones que no usen variables protegidas.',
      useCode: 'Usar código de recuperación',
      later: 'Ahora no',
      submit: 'Abrir bóveda',
    },
    identity: {
      hello: 'Se verificará tu identidad con Windows Hello.',
      useKey: 'Usar la clave maestra actual',
      useHello: 'Usar Windows Hello',
    },
    renewCode: {
      title: 'Generar nuevo código',
      body: 'El código de recuperación anterior dejará de servir.',
      submit: 'Generar',
    },
    recover: {
      title: 'Recuperar acceso a la bóveda',
      intro:
        'Escribe el código de recuperación que guardaste al activar la bóveda. Después crearás una clave maestra nueva y no perderás ningún valor.',
      code: 'Código de recuperación',
      group: (position: number) => `Grupo ${position}`,
      validFormat: 'Formato válido',
      note: 'El código que usaste deja de servir. Al terminar verás uno nuevo: guárdalo.',
      noCode: '¿Tampoco tienes el código? La única salida es',
      resetLink: 'restablecer la bóveda',
      noCodeEnd: ', y los valores protegidos se pierden.',
      submit: 'Recuperar acceso',
    },
    status: {
      label: 'Bóveda',
      locked: 'Protegidas bloqueadas',
      unlocked: (time: string) => `Desbloqueadas · ${time} · Bloquear ahora`,
      notOpen: 'Bloqueadas en este equipo · Ingresar clave maestra',
    },
    page: {
      title: 'Bóveda de variables protegidas',
      encrypted: 'Cifrada de extremo a extremo: Moray nunca ve tus valores ni tu clave maestra.',
      activeSince: (date: string) => `Activa desde el ${date}`,
      loading: 'Leyendo la bóveda…',
      none: 'Aún no has activado las variables protegidas.',
      activate: 'Activar variables protegidas',
      notOpen: 'Esta bóveda todavía no se abrió en este equipo.',
      enterKey: 'Ingresar clave maestra',
      unlocked: 'Desbloqueada',
      locksIn: (time: string) => `se bloquea en ${time}`,
      locked: 'Bloqueada',
      lockNow: 'Bloquear ahora',
      unlock: 'Desbloquear',
      unlocking: 'Desbloqueo',
      hello: 'Windows Hello en este equipo',
      helloHint: 'Huella, rostro o PIN. La clave maestra siempre queda como respaldo.',
      session: 'Mantener desbloqueada durante',
      sessionHint: 'Después se vuelven a ocultar los valores.',
      lockWithSystem: 'Bloquear al suspender o bloquear Windows',
      lockWithSystemHint: 'También al cerrar sesión en el sistema.',
      verifyOnCopy: 'Pedir verificación para copiar con valores',
      verifyOnCopyHint: 'Aunque la bóveda esté desbloqueada.',
      keys: 'Clave maestra y recuperación',
      masterKey: 'Clave maestra',
      masterKeyHint: (date: string | null) =>
        date ? `Cambiada por última vez el ${date}.` : 'Cifra tus valores protegidos.',
      change: 'Cambiar…',
      code: 'Código de recuperación',
      codeHint: (date: string | null) =>
        `${date ? `Generado el ${date}. ` : ''}Si lo pierdes, genera uno nuevo: el anterior deja de servir.`,
      renew: 'Generar nuevo…',
      forgot: '¿Olvidaste la clave maestra?',
      forgotHint: 'Usa tu código de recuperación para crear una nueva sin perder valores.',
      recover: 'Recuperar…',
      variables: 'Variables protegidas',
      columns: {
        name: 'Variable',
        place: 'Dónde',
        lastUsed: 'Última vez usada',
        actions: 'Acciones',
      },
      noVariables: 'Todavía no hay variables protegidas.',
      goTo: 'Ir a la variable',
      personal: 'Personalizada',
      inEnvironment: (collection: string, environment: string) =>
        `${collection} › ambiente ${environment}`,
      inCollection: (collection: string) => `${collection} › colección`,
      summary: (variables: number, collections: number) =>
        `${variables === 1 ? '1 variable protegida' : `${variables} variables protegidas`} en ${
          collections === 1 ? '1 colección' : `${collections} colecciones`
        }. Para quitar la protección, ábrela y cambia su tipo.`,
      used: {
        never: '—',
        now: 'ahora',
        minutes: (count: number) => `hace ${count} min`,
        hours: (count: number) => `hace ${count} h`,
        yesterday: 'ayer',
        days: (count: number) => `hace ${count} días`,
        date: (date: string) => `el ${date}`,
      },
      resetTitle: 'Restablecer la bóveda',
      resetHint:
        'Borra los valores de todas tus variables protegidas en todos tus equipos. Las variables se conservan, vacías. No se puede deshacer.',
      reset: 'Restablecer…',
    },
    changeKey: {
      title: 'Cambiar clave maestra',
      current: 'Clave maestra actual',
      next: 'Nueva clave maestra',
      confirm: 'Confirmar nueva clave',
      differs: 'Distinta de la clave anterior',
      renewCode: 'Generar también un nuevo código de recuperación',
      note: 'Tus valores no se vuelven a cifrar uno por uno: cambia la llave que los protege, así que es inmediato. La nueva clave se pedirá en los equipos que aún no tengan la bóveda abierta.',
      submit: 'Cambiar clave',
    },
    reset: {
      title: 'Restablecer la bóveda',
      irreversible: 'Esto no se puede deshacer.',
      body: (count: number) =>
        count === 1
          ? 'Se borra el valor de tu variable protegida en todos tus equipos. Ni Moray ni nadie puede recuperarlo.'
          : `Se borran los valores de tus ${count} variables protegidas en todos tus equipos. Ni Moray ni nadie puede recuperarlos.`,
      whatHappens: 'Qué pasará',
      consequences: [
        'Las variables se conservan con su nombre y lugar, pero **vacías**; los endpoints que las usan no se podrán enviar hasta que les des un valor.',
        'Se borran tu clave maestra y tu código de recuperación.',
        'Podrás crear una clave maestra nueva enseguida.',
        'No afecta a tus otras variables ni a tus colecciones.',
      ],
      word: 'RESTABLECER',
      typeToConfirm: 'Escribe **RESTABLECER** para confirmar',
      confirm: 'Restablecer la bóveda',
    },
    errors: {
      wrongKey: 'La clave no es correcta. Revísala e inténtalo de nuevo.',
      weakMasterKey: (length: number) =>
        `La clave maestra debe tener al menos ${length} caracteres.`,
      offline: 'No se pudo contactar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
      notOpen: 'La bóveda no está abierta en este equipo. Ingresa tu clave maestra.',
      locked: 'La bóveda está bloqueada. Desbloquéala para continuar.',
      biometricUnavailable: 'La verificación del equipo no está disponible. Usa tu clave maestra.',
      biometricDenied:
        'No se pudo verificar tu identidad. Inténtalo de nuevo o usa tu clave maestra.',
      corruptData:
        'Los datos de la bóveda están dañados. Si el problema continúa, restablece la bóveda.',
      noVaultRecord:
        'No se encontró la bóveda de esta cuenta. Créala desde una variable protegida.',
      storage: (message: string) => `No se pudo acceder a la bóveda: ${message}`,
    },
  },
  shortcuts: {
    send: 'Enviar',
    save: 'Guardar endpoint',
    saveAll: 'Guardar todos los borradores de la colección',
    newEndpoint: 'Nuevo endpoint en la colección activa',
    closeEndpoint: 'Cerrar el endpoint seleccionado',
    closeCollection: 'Cerrar la pestaña de colección',
    nextEndpoint: 'Siguiente endpoint abierto',
    previousEndpoint: 'Endpoint abierto anterior',
    goToCollection: 'Ir a la pestaña de colección N',
    openPicker: 'Abrir o crear colección en una pestaña nueva',
    focusUrl: 'Foco en la URL',
    environments: 'Ambientes de la colección',
    search: 'Buscar endpoint en la colección activa',
    settings: 'Ajustes',
  },
  settings: {
    open: 'Ajustes',
    title: 'Ajustes',
    reset: 'Restablecer ajustes',
    pages: {
      account: 'Cuenta',
      appearance: 'Apariencia',
      editor: 'Editor y atajos',
      vault: 'Bóveda',
      sync: 'Sincronización',
      about: 'Acerca de',
    },
    account: {
      signedInAs: (email: string) => `Sesión iniciada como ${email}.`,
      none: 'Sin cuenta: tus datos se guardan solo en este equipo.',
    },
    sync: { none: 'La sincronización no está disponible sin una cuenta.' },
    sections: {
      appearance: 'Apariencia',
      requests: 'Envío',
      editing: 'Edición',
      shortcuts: 'Atajos de teclado',
    },
    theme: {
      label: 'Tema',
      system: 'Según el sistema',
      light: 'Claro',
      dark: 'Oscuro',
    },
    accent: {
      label: 'Color de acento',
      default: 'Predeterminado',
      custom: 'Color personalizado',
      adjusted: 'Se ajusta automáticamente para que el texto se lea bien (contraste mínimo 4.5:1).',
      presets: {
        blue: 'Azul',
        green: 'Verde',
        violet: 'Violeta',
        orange: 'Naranja',
        rose: 'Rosa',
      },
    },
    fontSize: { label: 'Tamaño de letra', value: (size: number) => `${size} px` },
    layout: {
      label: 'Disposición',
      stacked: 'Editor arriba y respuesta abajo',
      sideBySide: 'Editor a la izquierda y respuesta a la derecha',
    },
    timeout: {
      label: 'Timeout de la petición (segundos)',
      hint: '0 espera sin límite.',
    },
    followRedirects: 'Seguir redirecciones',
    ignoreSsl: 'Ignorar errores de certificado SSL',
    trustedHosts: {
      title: 'Certificados aceptados en este equipo',
      remove: 'Quitar',
      removeLabel: (host: string) => `Quitar ${host}`,
    },
    ignoreSslWarning:
      'Úsalo solo con servidores de prueba: la conexión deja de verificar la identidad del servidor.',
    autosave: 'Autoguardar borradores tras 2 s sin escribir',
  },
  scripts: {
    protectedRead:
      'La variable «{name}» es protegida: los scripts no pueden leerla, así que se devuelve null.',
    protectedWrite:
      'No se puede cambiar «{name}» desde un script: es una variable protegida. Edítala desde el panel de variables.',
    invalidJson:
      'El body de la respuesta no es JSON válido. Revisa la respuesta antes de llamar a json().',
    timeout:
      'El script superó los 5 segundos y se detuvo. Revisa que no tenga bucles infinitos o esperas largas.',
    workerFailed: 'No se pudo ejecutar el script. Inténtalo de nuevo.',
    invalidMethod:
      'El método «{method}» no es válido. Usa GET, POST, PUT, PATCH, DELETE, HEAD u OPTIONS.',
    matchers: {
      toBe: [
        'Se esperaba que {actual} fuera {expected}',
        'Se esperaba que {actual} no fuera {expected}',
      ],
      toEqual: [
        'Se esperaba que {actual} fuera igual a {expected}',
        'Se esperaba que {actual} no fuera igual a {expected}',
      ],
      toBeTruthy: [
        'Se esperaba que {actual} fuera verdadero',
        'Se esperaba que {actual} no fuera verdadero',
      ],
      toBeFalsy: [
        'Se esperaba que {actual} fuera falso',
        'Se esperaba que {actual} no fuera falso',
      ],
      toContain: [
        'Se esperaba que {actual} contuviera {expected}',
        'Se esperaba que {actual} no contuviera {expected}',
      ],
      toMatch: [
        'Se esperaba que {actual} coincidiera con {expected}',
        'Se esperaba que {actual} no coincidiera con {expected}',
      ],
      toBeGreaterThan: [
        'Se esperaba que {actual} fuera mayor que {expected}',
        'Se esperaba que {actual} no fuera mayor que {expected}',
      ],
      toBeLessThan: [
        'Se esperaba que {actual} fuera menor que {expected}',
        'Se esperaba que {actual} no fuera menor que {expected}',
      ],
      toHaveProperty: [
        'Se esperaba que {actual} tuviera la propiedad {expected}',
        'Se esperaba que {actual} no tuviera la propiedad {expected}',
      ],
    },
    editor: {
      preScriptHint:
        'Se ejecuta antes de armar la petición. Puedes cambiar moray.request (url, method, headers, body) solo para este envío.',
      postScriptHint:
        'Se ejecuta con la respuesta. Usa moray.test, moray.expect, moray.log y moray.env.set.',
      placeholder: '// moray.log(moray.vars.get("host"))',
    },
    report: {
      noTests: 'Este envío no ejecutó tests. Declara alguno con moray.test en el post-script.',
      badge: (passed: number, total: number) =>
        `${passed === total ? '✓' : '✗'} ${passed}/${total} tests`,
      summary: (passed: number, total: number) => `${passed} de ${total} tests pasaron`,
      passed: 'Pasó',
      failed: 'Falló',
      noLogs: 'La consola está vacía. Usa moray.log en un script para escribir aquí.',
      phase: { pre: 'pre-script', post: 'post-script' },
      scriptError: (phase: string, message: string) => `El ${phase} falló: ${message}`,
    },
  },
  importer: {
    open: 'Importar',
    title: 'Importar',
    source: 'Qué importar',
    sources: {
      curl: 'Comando cURL',
      postmanCollection: 'Colección de Postman',
      postmanEnvironment: 'Ambiente de Postman',
      openapi: 'OpenAPI / Swagger',
    },
    tabsLabel: 'Qué importar',
    tabs: {
      curl: 'cURL',
      postmanCollection: 'Postman',
      postmanEnvironment: 'Ambiente de Postman',
      openapi: 'OpenAPI / Swagger',
    },
    pasteLabel: 'Pega el contenido o elige un archivo',
    chooseFile: 'Elegir archivo',
    changeFile: 'Cambiar archivo',
    noFile: 'Ningún archivo elegido',
    collectionName: 'Nombre de la colección',
    willCreate: 'Se creará',
    willAdd: 'Se agregará',
    rootEndpoints: 'Sin carpeta',
    endpoints: (count: number) => (count === 1 ? '1 endpoint' : `${count} endpoints`),
    variables: (count: number) => (count === 1 ? '1 variable' : `${count} variables`),
    environmentLine: (name: string) => `Ambiente ${name}`,
    environmentWithUrl: (name: string) => `Ambiente ${name} con URL base `,
    submitCollection: (count: number) =>
      `Importar ${count === 1 ? '1 endpoint' : `${count} endpoints`}`,
    submitAndOpen: (count: number) =>
      count === 0
        ? 'Importar y abrir'
        : count === 1
          ? 'Importar 1 endpoint y abrir'
          : `Importar ${count} endpoints y abrir`,
    submitEndpoint: 'Importar endpoint',
    submitEnvironment: 'Importar ambiente',
    targetCollection: 'Colección de destino',
    noCollectionForTarget: 'Crea o abre una colección antes de importar aquí.',
    useBaseUrl: (url: string) => `Usar ${url} como URL base del ambiente`,
    submit: 'Importar',
    done: 'Importación terminada',
    warningsTitle: 'Avisos',
    failures: {
      empty: 'No hay nada que importar. Pega el contenido o elige un archivo.',
      invalidJson: 'El texto no es JSON válido. Revisa que el archivo esté completo.',
      invalidDocument:
        'El contenido no tiene el formato esperado para este tipo de importación. Revisa que elegiste el tipo correcto.',
      unsupportedVersion:
        'Esta versión del formato no está soportada. Usa Postman v2.0/v2.1, OpenAPI 3 o Swagger 2.',
      noUrl: 'El comando cURL no incluye ninguna URL.',
      writeFailed: 'No se pudo guardar lo importado. No se creó nada; inténtalo de nuevo.',
    },
    results: {
      endpoint: (name: string) => `Endpoint «${name}» agregado a la colección.`,
      collection: (name: string, endpoints: number) =>
        `Colección «${name}» creada con ${endpoints} ${endpoints === 1 ? 'endpoint' : 'endpoints'}.`,
      environment: (name: string) => `Ambiente «${name}» agregado a la colección.`,
    },
    warnings: {
      scriptsNotConverted: (endpoint: string) =>
        `«${endpoint}»: sus scripts de Postman (pm.*) no se convierten; reescríbelos con la API moray.*.`,
      unsupportedBody: (endpoint: string, mode: string) =>
        `«${endpoint}»: el tipo de body «${mode}» no está soportado; se importó sin body.`,
      unsupportedAuth: (where: string, type: string) =>
        `«${where}»: la autenticación «${type}» no está soportada; configúrala a mano.`,
      unknownOption: (option: string) => `La opción de cURL ${option} se ignoró.`,
    },
  },
  status: {
    noEnvironments: 'Sin ambientes · URLs completas',
    noActiveEnvironment: 'Sin ambiente · URLs completas',
    onlyYou: 'Solo tú',
    pathVariable: 'path variable',
    variable: 'variable',
    ready: 'Listo',
    sending: 'Enviando…',
    cancelled: 'Cancelada',
    drafts: (count: number) => (count === 1 ? '1 borrador' : `${count} borradores`),
  },
} as const;
