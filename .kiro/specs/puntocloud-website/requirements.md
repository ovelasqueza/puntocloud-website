# Requirements Document

## Introduction

PuntoCloud es una empresa colombiana que vende software de punto de venta (POS), hardware POS (equipos y combos), servicios de desarrollo web y soluciones de inteligencia artificial y automatización. Este documento especifica el sitio web comercial de PuntoCloud, publicado en el dominio `puntocloud.com.co`.

El sitio es una landing page orientada a ventas con páginas comerciales por línea de negocio. Su objetivo principal es convertir visitantes en clientes potenciales (leads) mediante llamados a la acción claros, formularios de contacto y WhatsApp. El público objetivo son empresas y comercios en Colombia, por lo que todo el contenido se publica en español de Colombia (`es-CO`) y el SEO local tiene prioridad desde el primer día.

Restricciones acordadas con el cliente:

- El sitio se despliega en Cloudflare mediante integración con el repositorio Git del proyecto.
- Las animaciones y transiciones se implementan con GSAP (incluido ScrollTrigger).
- Las páginas se generan de forma estática en tiempo de compilación; solo el procesamiento de formularios se ejecuta del lado del servidor en Cloudflare.
- El stack recomendado (a confirmar en el diseño) es Astro + Tailwind CSS + GSAP, con Cloudflare Pages Functions o Workers para el procesamiento de formularios.

## Glossary

- **Sitio_Web**: El conjunto completo de páginas, recursos estáticos y funciones del servidor que componen el sitio de PuntoCloud en `puntocloud.com.co`.
- **Visitante**: Cualquier persona que accede al Sitio_Web desde un navegador.
- **Página_Inicio**: La página principal (`/`) que presenta la propuesta de valor y los servicios de PuntoCloud.
- **Página_POS_Software**: La página comercial del software de punto de venta de PuntoCloud.
- **Página_Desarrollo_Web**: La página comercial de los servicios de desarrollo de páginas web.
- **Página_Soluciones_IA**: La página comercial de integraciones de inteligencia artificial y automatizaciones.
- **Catálogo_Hardware**: La sección del Sitio_Web que lista los equipos POS y los Combos_POS a la venta.
- **Producto_Hardware**: Un equipo POS individual del Catálogo_Hardware (por ejemplo, impresora térmica, lector de código de barras, cajón monedero, terminal POS).
- **Combo_POS**: Un paquete comercial que agrupa dos o más Productos_Hardware y, opcionalmente, una licencia del software POS, con un precio conjunto.
- **Ficha_Producto**: La página de detalle de un Producto_Hardware o de un Combo_POS.
- **Página_Contacto**: La página dedicada a contacto y conversión, que contiene el Formulario_Contacto y los datos de contacto de PuntoCloud.
- **Página_Comercial**: Cualquiera de las siguientes páginas: Página_Inicio, Página_POS_Software, Página_Desarrollo_Web, Página_Soluciones_IA, Catálogo_Hardware, Ficha_Producto o Página_Contacto.
- **Encabezado**: El bloque superior común a todas las páginas, que contiene el logotipo, la navegación principal y el CTA principal.
- **Pie_Pagina**: El bloque inferior común a todas las páginas, con enlaces, datos de contacto, redes sociales y enlaces legales.
- **CTA**: Un llamado a la acción; un botón o enlace destacado que conduce al Formulario_Contacto, a WhatsApp o a una Ficha_Producto.
- **Formulario_Contacto**: El formulario web con el que un Visitante solicita información, cotización o demostración.
- **Lead**: El registro de una solicitud enviada correctamente desde el Formulario_Contacto.
- **Servicio_Leads**: La función del servidor desplegada en Cloudflare que recibe, valida, protege contra spam y notifica cada envío del Formulario_Contacto.
- **Verificador_Antispam**: El mecanismo de verificación de humanos (por ejemplo, Cloudflare Turnstile) que el Servicio_Leads consulta antes de aceptar un envío.
- **Notificador_Leads**: El componente del Servicio_Leads que envía la notificación de cada Lead al equipo comercial de PuntoCloud por correo electrónico.
- **Boton_WhatsApp**: El botón flotante y los CTA que abren una conversación de WhatsApp con el número comercial de PuntoCloud.
- **Mensaje_Prellenado**: El texto inicial que el Boton_WhatsApp incluye en la conversación según la página de origen.
- **Rastreador_Conversiones**: El componente que registra eventos de conversión (clic en CTA, clic en Boton_WhatsApp, envío de Formulario_Contacto) en la herramienta de analítica del Sitio_Web.
- **Banner_Consentimiento**: El aviso que solicita al Visitante su autorización para el tratamiento de datos y cookies no esenciales según la Ley 1581 de 2012 de Colombia.
- **Generador_Metadatos**: El componente que produce, para cada página, el título, la meta descripción, la URL canónica y las etiquetas Open Graph y Twitter Card.
- **Generador_Datos_Estructurados**: El componente que serializa entidades del Sitio_Web (organización, negocio local, productos, servicios, preguntas frecuentes, migas de pan, artículos) como bloques JSON-LD con vocabulario schema.org.
- **Generador_Sitemap**: El componente que produce `sitemap.xml` con las URL indexables del Sitio_Web en tiempo de compilación.
- **Archivo_Robots**: El archivo `robots.txt` publicado en la raíz del Sitio_Web.
- **Seccion_Blog**: La sección de artículos (`/blog`) que soporta la estrategia de contenidos SEO.
- **Articulo**: Una publicación individual de la Seccion_Blog.
- **Archivo_Contenido**: Un archivo del repositorio (Markdown, MDX, JSON o YAML) que define los datos de un Producto_Hardware, un Combo_POS, un Articulo o una pregunta frecuente.
- **Validador_Contenido**: El componente que valida cada Archivo_Contenido contra su esquema durante la compilación.
- **Formateador_Precio**: El componente que convierte un valor numérico en pesos colombianos en el texto mostrado al Visitante (por ejemplo, `$ 1.250.000`) y que interpreta ese texto de vuelta a un valor numérico.
- **Motor_Animaciones**: El conjunto de animaciones y transiciones del Sitio_Web implementadas con GSAP y ScrollTrigger.
- **Transicion_Pagina**: La animación que ocurre al navegar de una página a otra del Sitio_Web.
- **Preferencia_Movimiento_Reducido**: La configuración `prefers-reduced-motion: reduce` del sistema operativo o navegador del Visitante.
- **Sistema_Temas**: El componente que aplica la paleta de colores en modo claro o modo oscuro.
- **Core_Web_Vitals**: Las métricas de experiencia de Google: LCP (Largest Contentful Paint), INP (Interaction to Next Paint) y CLS (Cumulative Layout Shift).
- **Pipeline_Despliegue**: La integración de Cloudflare con el repositorio Git que compila y publica el Sitio_Web.
- **Rama_Produccion**: La rama `main` del repositorio Git.
- **Pagina_Error_404**: La página que el Sitio_Web muestra cuando una URL no existe.
- **Paginas_Legales**: La política de tratamiento de datos personales y los términos y condiciones de PuntoCloud.

## Requirements

### Requirement 1: Estructura y navegación global

**User Story:** Como Visitante, quiero una navegación clara y consistente en todo el sitio, para encontrar en pocos segundos el servicio o producto que necesito.

#### Acceptance Criteria

1. EL Sitio_Web DEBERÁ mostrar el Encabezado y el Pie_Pagina en todas las páginas.
2. EL Encabezado DEBERÁ contener enlaces a la Página_Inicio, la Página_POS_Software, la Página_Desarrollo_Web, la Página_Soluciones_IA, el Catálogo_Hardware, la Seccion_Blog y la Página_Contacto.
3. EL Encabezado DEBERÁ mostrar un CTA principal visible que conduzca a la Página_Contacto.
4. MIENTRAS el ancho del viewport sea menor a 1024 px, EL Encabezado DEBERÁ agrupar la navegación principal en un menú desplegable que se abre y se cierra con un botón.
5. CUANDO el Visitante pulse la tecla Escape con el menú desplegable abierto, EL Encabezado DEBERÁ cerrar el menú desplegable y devolver el foco al botón que lo abrió.
6. EL Encabezado DEBERÁ marcar el enlace de la página actual con un estilo visual distinto y con el atributo `aria-current="page"`.
7. MIENTRAS el Visitante se desplace hacia abajo más de 80 px, EL Encabezado DEBERÁ permanecer fijo en la parte superior del viewport.
8. EL Sitio_Web DEBERÁ mostrar migas de pan en toda página cuya profundidad de URL sea de dos o más niveles.
9. EL Pie_Pagina DEBERÁ contener el número de WhatsApp, el correo electrónico comercial, la ciudad de operación, los enlaces a redes sociales y los enlaces a las Paginas_Legales.

### Requirement 2: Página de inicio y propuesta de valor

**User Story:** Como dueño de un negocio en Colombia, quiero entender en la primera pantalla qué ofrece PuntoCloud y por qué elegirlo, para decidir si continúo explorando o pido una cotización.

#### Acceptance Criteria

1. EL Página_Inicio DEBERÁ mostrar en la primera pantalla un titular con la propuesta de valor, un subtítulo de apoyo, un CTA hacia la Página_Contacto y un CTA hacia el Boton_WhatsApp.
2. EL Página_Inicio DEBERÁ presentar una sección de servicios con una tarjeta para cada línea de negocio: software POS, hardware POS, desarrollo web y soluciones de IA.
3. CUANDO el Visitante active una tarjeta de servicio, EL Página_Inicio DEBERÁ navegar a la Página_Comercial correspondiente a esa línea de negocio.
4. EL Página_Inicio DEBERÁ mostrar señales de confianza que incluyan logotipos o nombres de clientes, testimonios con nombre y tipo de negocio del autor, y cifras verificables de la empresa.
5. EL Página_Inicio DEBERÁ mostrar una sección de preguntas frecuentes con al menos cinco preguntas y respuestas.
6. EL Página_Inicio DEBERÁ mostrar una sección final de conversión con el Formulario_Contacto o un CTA hacia la Página_Contacto.

### Requirement 3: Página comercial del software POS

**User Story:** Como dueño de un comercio, quiero conocer las funciones, planes y precios del software POS, para evaluar si se ajusta a mi negocio y solicitar una demostración.

#### Acceptance Criteria

1. EL Página_POS_Software DEBERÁ presentar las funciones principales del software POS agrupadas por categoría (ventas, inventario, facturación electrónica, reportes y gestión de usuarios).
2. EL Página_POS_Software DEBERÁ mostrar una tabla de planes con nombre del plan, precio mensual en pesos colombianos formateado por el Formateador_Precio, y funciones incluidas en cada plan.
3. EL Página_POS_Software DEBERÁ indicar los tipos de negocio para los que el software POS está diseñado (por ejemplo, tiendas, restaurantes, droguerías y ferreterías).
4. EL Página_POS_Software DEBERÁ mostrar un CTA "Solicitar demostración" que abra el Formulario_Contacto con el interés "Software POS" preseleccionado.
5. EL Página_POS_Software DEBERÁ mostrar una sección de preguntas frecuentes específicas del software POS.
6. EL Página_POS_Software DEBERÁ mostrar un enlace hacia los Combos_POS que incluyen licencia del software POS.

### Requirement 4: Página comercial de desarrollo web

**User Story:** Como empresario, quiero ver qué tipos de sitios web desarrolla PuntoCloud, cómo trabaja y ejemplos de proyectos, para confiar en el servicio y pedir una cotización.

#### Acceptance Criteria

1. EL Página_Desarrollo_Web DEBERÁ describir los tipos de proyecto ofrecidos: landing pages, sitios corporativos, tiendas en línea y aplicaciones web a la medida.
2. EL Página_Desarrollo_Web DEBERÁ mostrar el proceso de trabajo dividido en etapas numeradas, con el nombre y una descripción de cada etapa.
3. EL Página_Desarrollo_Web DEBERÁ mostrar un portafolio con al menos tres proyectos, cada uno con imagen, nombre del cliente o sector, y resultado obtenido.
4. EL Página_Desarrollo_Web DEBERÁ mostrar paquetes de servicio con nombre, alcance incluido y precio desde, en pesos colombianos formateado por el Formateador_Precio.
5. EL Página_Desarrollo_Web DEBERÁ mostrar un CTA "Cotizar mi sitio web" que abra el Formulario_Contacto con el interés "Desarrollo web" preseleccionado.

### Requirement 5: Página comercial de soluciones de IA

**User Story:** Como gerente de una empresa, quiero conocer qué integraciones de IA y automatizaciones ofrece PuntoCloud, para identificar oportunidades de ahorro de tiempo en mi operación.

#### Acceptance Criteria

1. EL Página_Soluciones_IA DEBERÁ describir las soluciones ofrecidas: chatbots de atención al cliente, asistentes de WhatsApp, automatización de procesos y análisis de datos.
2. EL Página_Soluciones_IA DEBERÁ presentar al menos tres casos de uso, cada uno con el problema del negocio, la solución aplicada y el beneficio esperado.
3. EL Página_Soluciones_IA DEBERÁ indicar las herramientas y plataformas con las que se integran las soluciones (por ejemplo, WhatsApp Business, hojas de cálculo, CRM y el software POS de PuntoCloud).
4. EL Página_Soluciones_IA DEBERÁ mostrar un CTA "Agendar asesoría" que abra el Formulario_Contacto con el interés "Soluciones de IA" preseleccionado.

### Requirement 6: Catálogo de hardware POS

**User Story:** Como dueño de un comercio, quiero explorar los equipos y combos POS con sus precios y especificaciones, para elegir el equipo adecuado y cotizarlo.

#### Acceptance Criteria

1. EL Catálogo_Hardware DEBERÁ listar todos los Productos_Hardware y Combos_POS publicados, cada uno con imagen, nombre, precio en pesos colombianos formateado por el Formateador_Precio y enlace a su Ficha_Producto.
2. EL Catálogo_Hardware DEBERÁ ofrecer filtros por categoría de equipo y por tipo de elemento (Producto_Hardware o Combo_POS).
3. CUANDO el Visitante seleccione un filtro, EL Catálogo_Hardware DEBERÁ mostrar únicamente los elementos que cumplen todos los filtros seleccionados, sin recargar la página.
4. CUANDO el Visitante seleccione un filtro, EL Catálogo_Hardware DEBERÁ reflejar los filtros seleccionados en los parámetros de la URL.
5. CUANDO el Visitante abra una URL del Catálogo_Hardware que contiene parámetros de filtro, EL Catálogo_Hardware DEBERÁ aplicar esos filtros al cargar la página.
6. SI ningún elemento cumple los filtros seleccionados, ENTONCES EL Catálogo_Hardware DEBERÁ mostrar un mensaje de "sin resultados" con un botón para limpiar los filtros.
7. EL Catálogo_Hardware DEBERÁ mostrar el número de elementos visibles después de aplicar los filtros.
8. MIENTRAS JavaScript no esté disponible en el navegador, EL Catálogo_Hardware DEBERÁ mostrar el listado completo de elementos sin filtrar.

### Requirement 7: Ficha de producto y combo

**User Story:** Como comprador, quiero ver el detalle de cada equipo o combo, para confirmar especificaciones y compatibilidad antes de pedir una cotización.

#### Acceptance Criteria

1. EL Ficha_Producto DEBERÁ mostrar nombre, galería de imágenes, precio en pesos colombianos formateado por el Formateador_Precio, descripción, especificaciones técnicas en formato de tabla y disponibilidad.
2. CUANDO la Ficha_Producto corresponda a un Combo_POS, EL Ficha_Producto DEBERÁ listar cada Producto_Hardware incluido con enlace a la Ficha_Producto de ese Producto_Hardware.
3. CUANDO la Ficha_Producto corresponda a un Combo_POS que incluye licencia del software POS, EL Ficha_Producto DEBERÁ indicar el plan de software incluido y enlazar a la Página_POS_Software.
4. EL Ficha_Producto DEBERÁ mostrar un CTA "Cotizar por WhatsApp" que abra el Boton_WhatsApp con un Mensaje_Prellenado que contenga el nombre del producto y la URL de la Ficha_Producto.
5. EL Ficha_Producto DEBERÁ mostrar un CTA "Solicitar cotización" que abra el Formulario_Contacto con el interés "Hardware POS" y el nombre del producto preseleccionados.
6. EL Ficha_Producto DEBERÁ mostrar hasta cuatro productos relacionados de la misma categoría.

### Requirement 8: Gestión y validación del contenido del catálogo

**User Story:** Como administrador del sitio, quiero agregar o modificar productos, combos y artículos editando archivos en el repositorio, para actualizar el catálogo sin modificar código.

#### Acceptance Criteria

1. EL Sitio_Web DEBERÁ generar una Ficha_Producto por cada Archivo_Contenido de Producto_Hardware o Combo_POS con estado "publicado".
2. EL Validador_Contenido DEBERÁ validar, durante la compilación, que cada Archivo_Contenido de producto contenga identificador único, nombre, categoría, precio entero mayor que cero en pesos colombianos, al menos una imagen con texto alternativo y estado.
3. SI un Archivo_Contenido no cumple su esquema, ENTONCES EL Validador_Contenido DEBERÁ detener la compilación e informar la ruta del archivo, el campo inválido y el motivo.
4. SI un Combo_POS referencia un identificador de Producto_Hardware que no existe, ENTONCES EL Validador_Contenido DEBERÁ detener la compilación e informar el identificador inexistente.
5. SI dos Archivos_Contenido del mismo tipo comparten el mismo identificador o la misma URL, ENTONCES EL Validador_Contenido DEBERÁ detener la compilación e informar ambos archivos.
6. EL Sitio_Web DEBERÁ excluir del listado, del Generador_Sitemap y de la compilación de páginas todo Archivo_Contenido con estado "borrador".

### Requirement 9: Formato de precios en pesos colombianos

**User Story:** Como Visitante colombiano, quiero ver los precios en el formato local que conozco, para entender el valor sin ambigüedad.

#### Acceptance Criteria

1. EL Formateador_Precio DEBERÁ convertir un valor entero no negativo en pesos colombianos en un texto con el símbolo `$`, un espacio, punto como separador de miles y sin decimales (por ejemplo, `1250000` se convierte en `$ 1.250.000`).
2. EL Formateador_Precio DEBERÁ interpretar un texto de precio con el formato definido en el criterio 1 y devolver el valor entero correspondiente.
3. SI el texto recibido por el Formateador_Precio no cumple el formato definido en el criterio 1, ENTONCES EL Formateador_Precio DEBERÁ devolver un error que indique el texto inválido.
4. PARA TODO valor entero no negativo, formatear con el Formateador_Precio y luego interpretar el resultado DEBERÁ producir el valor original (propiedad de ida y vuelta).
5. DONDE un precio incluya IVA, EL Sitio_Web DEBERÁ mostrar junto al precio la leyenda "IVA incluido".

### Requirement 10: Formulario de contacto (lado del cliente)

**User Story:** Como Visitante interesado, quiero enviar mis datos en un formulario corto que me indique claramente cualquier error, para que PuntoCloud me contacte con una propuesta.

#### Acceptance Criteria

1. EL Formulario_Contacto DEBERÁ solicitar nombre, nombre del negocio, correo electrónico, número de celular colombiano, ciudad, interés (Software POS, Hardware POS, Desarrollo web, Soluciones de IA u Otro) y mensaje.
2. EL Formulario_Contacto DEBERÁ marcar como obligatorios los campos nombre, correo electrónico o celular, interés y la casilla de autorización de tratamiento de datos.
3. EL Formulario_Contacto DEBERÁ asociar cada campo a una etiqueta visible y declarar los atributos de autocompletado correspondientes (`name`, `organization`, `email`, `tel`, `address-level2`).
4. CUANDO el Visitante abandone un campo con un valor inválido, EL Formulario_Contacto DEBERÁ mostrar junto al campo un mensaje de error que describa cómo corregir el valor.
5. EL Formulario_Contacto DEBERÁ aceptar como celular válido un número de 10 dígitos que empiece por 3, con o sin el prefijo `+57`.
6. CUANDO el Visitante envíe el Formulario_Contacto con campos inválidos, EL Formulario_Contacto DEBERÁ mover el foco al primer campo inválido y anunciar los errores a los lectores de pantalla.
7. CUANDO el Visitante envíe el Formulario_Contacto con todos los campos válidos, EL Formulario_Contacto DEBERÁ deshabilitar el botón de envío y mostrar un indicador de progreso hasta recibir la respuesta del Servicio_Leads.
8. CUANDO el Servicio_Leads confirme la recepción, EL Formulario_Contacto DEBERÁ mostrar un mensaje de confirmación con el tiempo estimado de respuesta y un enlace al Boton_WhatsApp.
9. SI el Servicio_Leads responde con un error o no responde en 15 segundos, ENTONCES EL Formulario_Contacto DEBERÁ conservar los datos ingresados, mostrar un mensaje de error y ofrecer el Boton_WhatsApp como canal alternativo.
10. CUANDO un CTA abra el Formulario_Contacto con un interés o un producto preseleccionado, EL Formulario_Contacto DEBERÁ mostrar esos valores ya cargados en los campos correspondientes.
11. MIENTRAS JavaScript no esté disponible en el navegador, EL Formulario_Contacto DEBERÁ enviarse mediante un envío HTML estándar al Servicio_Leads.

### Requirement 11: Procesamiento de leads (lado del servidor)

**User Story:** Como equipo comercial de PuntoCloud, quiero recibir cada solicitud válida de inmediato y sin spam, para responder a tiempo a los clientes potenciales.

#### Acceptance Criteria

1. CUANDO el Servicio_Leads reciba un envío, EL Servicio_Leads DEBERÁ validar todos los campos con las mismas reglas del Formulario_Contacto antes de aceptarlo.
2. SI algún campo del envío es inválido, ENTONCES EL Servicio_Leads DEBERÁ responder con código HTTP 400 y la lista de campos inválidos con su motivo.
3. CUANDO el Servicio_Leads reciba un envío, EL Servicio_Leads DEBERÁ validar el token del Verificador_Antispam antes de procesar el envío.
4. SI el token del Verificador_Antispam es inválido o falta, ENTONCES EL Servicio_Leads DEBERÁ rechazar el envío con código HTTP 403 y descartar el envío.
5. SI una misma dirección IP realiza más de 5 envíos en 10 minutos, ENTONCES EL Servicio_Leads DEBERÁ rechazar los envíos adicionales con código HTTP 429.
6. CUANDO el Servicio_Leads acepte un envío válido, EL Notificador_Leads DEBERÁ enviar al correo comercial de PuntoCloud un mensaje con todos los campos del Lead, la página de origen y la fecha y hora en zona horaria de Colombia (UTC-5).
7. CUANDO el Notificador_Leads confirme el envío de la notificación, EL Servicio_Leads DEBERÁ responder con código HTTP 200 en un tiempo menor a 5 segundos.
8. SI el Notificador_Leads falla al enviar la notificación, ENTONCES EL Servicio_Leads DEBERÁ registrar el error sin datos personales en el registro de la función y responder con código HTTP 502.
9. EL Servicio_Leads DEBERÁ leer las credenciales del servicio de correo y del Verificador_Antispam desde variables de entorno o secretos de Cloudflare.
10. EL Servicio_Leads DEBERÁ eliminar etiquetas HTML y caracteres de control de los valores recibidos antes de incluirlos en la notificación.

### Requirement 12: Contacto por WhatsApp

**User Story:** Como Visitante, quiero escribir a PuntoCloud por WhatsApp con un solo toque, para resolver dudas de inmediato desde el celular.

#### Acceptance Criteria

1. EL Sitio_Web DEBERÁ mostrar el Boton_WhatsApp flotante en la esquina inferior derecha de todas las páginas, excepto en la Pagina_Error_404.
2. CUANDO el Visitante active el Boton_WhatsApp, EL Boton_WhatsApp DEBERÁ abrir el enlace `https://wa.me/` con el número comercial de PuntoCloud y el Mensaje_Prellenado de la página actual codificado en la URL.
3. EL Sitio_Web DEBERÁ definir un Mensaje_Prellenado distinto para cada línea de negocio y para cada Ficha_Producto.
4. EL Boton_WhatsApp DEBERÁ tener un nombre accesible que indique "Escribir a PuntoCloud por WhatsApp".
5. MIENTRAS el Formulario_Contacto esté visible en el viewport en pantallas menores a 768 px, EL Boton_WhatsApp DEBERÁ ubicarse de forma que no cubra ningún campo ni el botón de envío.

### Requirement 13: Seguimiento de conversiones y privacidad

**User Story:** Como responsable de marketing, quiero medir qué páginas y CTA generan contactos, respetando la ley colombiana de protección de datos, para optimizar la inversión comercial.

#### Acceptance Criteria

1. CUANDO el Visitante active un CTA, EL Rastreador_Conversiones DEBERÁ registrar un evento con el identificador del CTA y la página de origen.
2. CUANDO el Visitante active el Boton_WhatsApp, EL Rastreador_Conversiones DEBERÁ registrar un evento "whatsapp_click" con la página de origen.
3. CUANDO el Servicio_Leads confirme la recepción de un Lead, EL Rastreador_Conversiones DEBERÁ registrar un evento "lead_enviado" con el interés seleccionado y sin datos personales del Visitante.
4. CUANDO el Visitante cargue el Sitio_Web por primera vez, EL Banner_Consentimiento DEBERÁ solicitar autorización para cookies y analítica no esenciales, con opciones de aceptar y rechazar de igual prominencia.
5. MIENTRAS el Visitante no haya aceptado las cookies no esenciales, EL Rastreador_Conversiones DEBERÁ usar únicamente analítica sin cookies ni identificadores persistentes.
6. CUANDO el Visitante registre su decisión en el Banner_Consentimiento, EL Sitio_Web DEBERÁ conservar la decisión durante 12 meses y ocultar el Banner_Consentimiento.
7. EL Formulario_Contacto DEBERÁ incluir una casilla de autorización de tratamiento de datos personales, desmarcada por defecto, con enlace a la política de tratamiento de datos.

### Requirement 14: Metadatos SEO por página

**User Story:** Como responsable de marketing, quiero que cada página tenga metadatos optimizados para Google y redes sociales, para mejorar el posicionamiento y la tasa de clics.

#### Acceptance Criteria

1. EL Generador_Metadatos DEBERÁ producir para cada página un elemento `title` único de entre 30 y 60 caracteres.
2. EL Generador_Metadatos DEBERÁ producir para cada página una meta descripción única de entre 70 y 160 caracteres.
3. EL Generador_Metadatos DEBERÁ producir para cada página una URL canónica absoluta con el dominio `https://puntocloud.com.co`, sin parámetros de consulta y con una política de barra final consistente en todo el Sitio_Web.
4. EL Generador_Metadatos DEBERÁ producir para cada página las etiquetas Open Graph `og:title`, `og:description`, `og:url`, `og:image`, `og:type` y `og:locale` con valor `es_CO`, y la etiqueta `twitter:card` con valor `summary_large_image`.
5. EL Generador_Metadatos DEBERÁ asignar a cada página una imagen Open Graph de 1200 × 630 px.
6. EL Sitio_Web DEBERÁ declarar `lang="es-CO"` en el elemento `html` de cada página.
7. EL Sitio_Web DEBERÁ usar exactamente un elemento `h1` por página y una jerarquía de encabezados sin saltos de nivel.
8. SI una página carece de título, meta descripción o imagen Open Graph en su definición, ENTONCES EL Generador_Metadatos DEBERÁ detener la compilación e informar la ruta de la página y el campo faltante.
9. SI dos páginas producen el mismo `title` o la misma meta descripción, ENTONCES EL Generador_Metadatos DEBERÁ detener la compilación e informar ambas rutas.
10. EL Sitio_Web DEBERÁ usar URL en minúsculas, en español y con palabras separadas por guiones (por ejemplo, `/software-pos`, `/hardware-pos/combos`).

### Requirement 15: Datos estructurados

**User Story:** Como responsable de marketing, quiero que Google entienda la empresa, productos, servicios y preguntas frecuentes, para obtener resultados enriquecidos y presencia en búsquedas locales.

#### Acceptance Criteria

1. EL Generador_Datos_Estructurados DEBERÁ incluir en la Página_Inicio un bloque JSON-LD de tipo `Organization` y otro de tipo `LocalBusiness` con nombre, URL, logotipo, teléfono, correo, dirección en Colombia, área de servicio y perfiles de redes sociales.
2. EL Generador_Datos_Estructurados DEBERÁ incluir en cada Ficha_Producto un bloque JSON-LD de tipo `Product` con nombre, imagen, descripción, marca, SKU y una oferta `Offer` con precio, moneda `COP` y disponibilidad.
3. EL Generador_Datos_Estructurados DEBERÁ incluir en la Página_POS_Software, la Página_Desarrollo_Web y la Página_Soluciones_IA un bloque JSON-LD de tipo `Service` con nombre, descripción, proveedor y área de servicio.
4. EL Generador_Datos_Estructurados DEBERÁ incluir un bloque JSON-LD de tipo `FAQPage` en cada página que muestre una sección de preguntas frecuentes, con las mismas preguntas y respuestas visibles en la página.
5. EL Generador_Datos_Estructurados DEBERÁ incluir un bloque JSON-LD de tipo `BreadcrumbList` en cada página que muestre migas de pan, con los mismos elementos visibles en las migas de pan.
6. EL Generador_Datos_Estructurados DEBERÁ incluir en cada Articulo un bloque JSON-LD de tipo `Article` con titular, autor, fecha de publicación, fecha de modificación e imagen.
7. EL Generador_Datos_Estructurados DEBERÁ producir bloques JSON-LD sintácticamente válidos y escapar los caracteres que puedan cerrar el elemento `script` que los contiene.
8. PARA TODA entidad del Sitio_Web, serializar con el Generador_Datos_Estructurados y luego interpretar el JSON-LD resultante DEBERÁ producir los mismos valores de los campos de la entidad original (propiedad de ida y vuelta).

### Requirement 16: Sitemap, robots e indexación

**User Story:** Como responsable de marketing, quiero que los buscadores descubran e indexen todas las páginas públicas, para que el sitio aparezca en Google desde el lanzamiento.

#### Acceptance Criteria

1. EL Generador_Sitemap DEBERÁ producir `https://puntocloud.com.co/sitemap.xml` con la URL canónica de cada página indexable y su fecha de última modificación.
2. EL Generador_Sitemap DEBERÁ excluir del sitemap la Pagina_Error_404, las páginas de confirmación y toda página marcada como no indexable.
3. PARA TODA URL incluida en el sitemap, la URL DEBERÁ coincidir con la URL canónica declarada por la página correspondiente.
4. EL Archivo_Robots DEBERÁ permitir el rastreo de todas las páginas públicas e indicar la ubicación de `sitemap.xml`.
5. MIENTRAS el Sitio_Web se sirva desde un dominio de vista previa distinto de `puntocloud.com.co`, EL Sitio_Web DEBERÁ indicar `noindex` en todas las páginas.
6. DONDE una página esté marcada como no indexable, EL Sitio_Web DEBERÁ incluir la meta etiqueta `robots` con valor `noindex`.

### Requirement 17: Estrategia de contenidos y blog

**User Story:** Como responsable de marketing, quiero publicar artículos útiles para comerciantes colombianos, para atraer tráfico orgánico de búsquedas relacionadas con POS, facturación electrónica, sitios web e IA.

#### Acceptance Criteria

1. EL Seccion_Blog DEBERÁ listar los Articulos publicados en orden de fecha de publicación descendente, con título, extracto, imagen, categoría y fecha.
2. EL Seccion_Blog DEBERÁ agrupar los Articulos por categoría y generar una página de listado por cada categoría.
3. EL Articulo DEBERÁ mostrar título, autor, fecha de publicación, tiempo estimado de lectura, contenido y un CTA hacia la Página_Comercial relacionada con la categoría del Articulo.
4. EL Articulo DEBERÁ mostrar hasta tres Articulos relacionados de la misma categoría.
5. MIENTRAS la Seccion_Blog tenga más de 12 Articulos publicados, EL Seccion_Blog DEBERÁ paginar el listado en páginas de 12 Articulos con URL propias.
6. EL Sitio_Web DEBERÁ publicar un feed RSS con los Articulos publicados.

### Requirement 18: Rendimiento y Core Web Vitals

**User Story:** Como Visitante en un celular con conexión 4G, quiero que las páginas carguen rápido y sin saltos, para no abandonar el sitio.

#### Acceptance Criteria

1. EL Sitio_Web DEBERÁ obtener en cada Página_Comercial un LCP menor o igual a 2,5 segundos en el percentil 75, medido con el perfil móvil de Lighthouse.
2. EL Sitio_Web DEBERÁ obtener en cada Página_Comercial un CLS menor o igual a 0,1.
3. EL Sitio_Web DEBERÁ obtener en cada Página_Comercial un INP menor o igual a 200 ms en el percentil 75.
4. EL Sitio_Web DEBERÁ obtener en cada Página_Comercial una puntuación de Lighthouse móvil mayor o igual a 90 en Rendimiento y mayor o igual a 95 en Accesibilidad, Buenas prácticas y SEO.
5. EL Sitio_Web DEBERÁ entregar en cada página un total de JavaScript comprimido menor o igual a 120 KB en la carga inicial.
6. EL Sitio_Web DEBERÁ servir las imágenes en formatos AVIF o WebP, con dimensiones explícitas de ancho y alto y con variantes responsivas según el ancho del viewport.
7. EL Sitio_Web DEBERÁ cargar de forma diferida las imágenes que están fuera de la primera pantalla y cargar con prioridad alta la imagen del elemento LCP.
8. EL Sitio_Web DEBERÁ mostrar el texto durante la carga de fuentes web, sin bloquear el renderizado.

### Requirement 19: Animaciones con GSAP

**User Story:** Como Visitante, quiero animaciones modernas y fluidas que hagan la experiencia memorable, sin que afecten la velocidad ni mi comodidad.

#### Acceptance Criteria

1. EL Motor_Animaciones DEBERÁ animar la entrada de los elementos de la sección principal de la Página_Inicio (titular, subtítulo, CTA e ilustración) en una secuencia con duración total menor o igual a 1,5 segundos.
2. CUANDO una sección entre en el viewport durante el desplazamiento, EL Motor_Animaciones DEBERÁ reproducir la animación de revelado definida para esa sección.
3. EL Motor_Animaciones DEBERÁ animar únicamente propiedades de transformación y opacidad.
4. EL Motor_Animaciones DEBERÁ mostrar el contenido completo y legible antes de ejecutar cualquier animación, de modo que el contenido sea visible si la animación no se ejecuta.
5. MIENTRAS la Preferencia_Movimiento_Reducido esté activa, EL Motor_Animaciones DEBERÁ reemplazar las animaciones de desplazamiento, paralaje y movimiento por transiciones de opacidad de 200 ms o menos.
6. CUANDO el Visitante navegue a otra página, EL Motor_Animaciones DEBERÁ eliminar las animaciones y los ScrollTriggers de la página anterior.
7. EL Motor_Animaciones DEBERÁ cargar GSAP después del renderizado inicial, de modo que la carga de GSAP no retrase el LCP.
8. MIENTRAS una animación esté en ejecución, EL Motor_Animaciones DEBERÁ mantener la reproducción a 60 cuadros por segundo en un dispositivo móvil de gama media.
9. DONDE una animación tenga una duración mayor a 5 segundos o se repita en bucle, EL Motor_Animaciones DEBERÁ ofrecer un control para pausarla.

### Requirement 20: Transiciones entre páginas

**User Story:** Como Visitante, quiero que el cambio entre páginas se sienta continuo, para percibir el sitio como una aplicación moderna.

#### Acceptance Criteria

1. CUANDO el Visitante navegue entre dos páginas del Sitio_Web, EL Sitio_Web DEBERÁ ejecutar una Transicion_Pagina con duración menor o igual a 400 ms.
2. CUANDO el Visitante navegue desde una tarjeta del Catálogo_Hardware a su Ficha_Producto, EL Sitio_Web DEBERÁ animar la imagen del producto desde su posición en la tarjeta hasta su posición en la Ficha_Producto.
3. SI el navegador no soporta transiciones de vista, ENTONCES EL Sitio_Web DEBERÁ realizar la navegación estándar sin Transicion_Pagina.
4. MIENTRAS la Preferencia_Movimiento_Reducido esté activa, EL Sitio_Web DEBERÁ reemplazar la Transicion_Pagina por un fundido de opacidad de 200 ms o menos.
5. CUANDO finalice una navegación, EL Sitio_Web DEBERÁ mover el foco al inicio del contenido principal y anunciar el título de la nueva página a los lectores de pantalla.

### Requirement 21: Paleta de colores y temas

**User Story:** Como Visitante, quiero una identidad visual atractiva y cómoda en modo claro u oscuro, para recordar la marca y leer sin esfuerzo.

#### Acceptance Criteria

1. EL Sistema_Temas DEBERÁ definir la paleta de colores de la marca como variables de diseño con colores primario, secundario, de acento, neutros y semánticos (éxito, error, advertencia) para el modo claro y el modo oscuro.
2. EL Sistema_Temas DEBERÁ garantizar una relación de contraste mínima de 4,5:1 para texto normal y de 3:1 para texto grande y componentes de interfaz, en ambos modos.
3. CUANDO el Visitante cargue el Sitio_Web por primera vez, EL Sistema_Temas DEBERÁ aplicar el modo que coincide con la preferencia de color del sistema operativo del Visitante.
4. CUANDO el Visitante active el selector de tema, EL Sistema_Temas DEBERÁ cambiar entre modo claro y modo oscuro y conservar la elección para las siguientes visitas.
5. EL Sistema_Temas DEBERÁ aplicar el modo seleccionado antes del primer renderizado, sin mostrar un destello del modo contrario.

### Requirement 22: Diseño responsivo

**User Story:** Como Visitante, quiero usar el sitio cómodamente desde celular, tableta o computador, ya que la mayoría de mis búsquedas las hago desde el celular.

#### Acceptance Criteria

1. EL Sitio_Web DEBERÁ presentar todo el contenido sin desplazamiento horizontal en viewports de 320 px a 2560 px de ancho.
2. EL Sitio_Web DEBERÁ ofrecer en cada control interactivo un área táctil mínima de 44 × 44 px en pantallas táctiles.
3. EL Sitio_Web DEBERÁ mantener el contenido legible y funcional cuando el Visitante amplíe el texto al 200 %.
4. EL Sitio_Web DEBERÁ adaptar la disposición de las tarjetas de servicios, productos y artículos según el ancho disponible de su contenedor.

### Requirement 23: Accesibilidad

**User Story:** Como Visitante con discapacidad, quiero navegar el sitio con teclado y lector de pantalla, para acceder a la misma información y canales de contacto que cualquier otro cliente.

#### Acceptance Criteria

1. EL Sitio_Web DEBERÁ cumplir los criterios de conformidad nivel AA de WCAG 2.2.
2. EL Sitio_Web DEBERÁ ofrecer un enlace "Saltar al contenido" como primer elemento enfocable de cada página.
3. EL Sitio_Web DEBERÁ permitir operar todos los controles interactivos con teclado, en un orden de foco que sigue el orden visual.
4. EL Sitio_Web DEBERÁ mostrar un indicador de foco visible con contraste mínimo de 3:1 en todos los elementos enfocables.
5. EL Sitio_Web DEBERÁ incluir texto alternativo descriptivo en las imágenes informativas y texto alternativo vacío en las imágenes decorativas.
6. EL Sitio_Web DEBERÁ estructurar cada página con los puntos de referencia `header`, `nav`, `main` y `footer`.

### Requirement 24: Páginas legales y de error

**User Story:** Como Visitante, quiero conocer cómo se tratan mis datos y no perderme si llego a una URL inexistente, para confiar en la empresa y seguir navegando.

#### Acceptance Criteria

1. EL Sitio_Web DEBERÁ publicar la política de tratamiento de datos personales conforme a la Ley 1581 de 2012 y los términos y condiciones, enlazados desde el Pie_Pagina.
2. CUANDO el Visitante solicite una URL inexistente, EL Sitio_Web DEBERÁ responder con código HTTP 404 y mostrar la Pagina_Error_404.
3. EL Pagina_Error_404 DEBERÁ mostrar un mensaje en español, un enlace a la Página_Inicio y enlaces a las Páginas_Comerciales principales.

### Requirement 25: Despliegue en Cloudflare mediante Git

**User Story:** Como administrador del sitio, quiero que cada cambio en el repositorio se publique automáticamente en Cloudflare, para actualizar el sitio sin pasos manuales.

#### Acceptance Criteria

1. CUANDO se integre un cambio en la Rama_Produccion, EL Pipeline_Despliegue DEBERÁ compilar el Sitio_Web y publicarlo en `https://puntocloud.com.co`.
2. CUANDO se abra o actualice una solicitud de integración (pull request) hacia la Rama_Produccion, EL Pipeline_Despliegue DEBERÁ publicar una vista previa del Sitio_Web en una URL de vista previa única.
3. SI la compilación falla, ENTONCES EL Pipeline_Despliegue DEBERÁ conservar publicada la versión anterior del Sitio_Web y reportar el error en el registro de compilación.
4. CUANDO el Visitante solicite `www.puntocloud.com.co` o una URL con `http://`, EL Sitio_Web DEBERÁ redirigir con código HTTP 301 a la URL equivalente en `https://puntocloud.com.co`.
5. EL Sitio_Web DEBERÁ documentar en el repositorio los comandos de compilación, la versión del entorno de ejecución y las variables de entorno requeridas por el Pipeline_Despliegue.
6. EL Pipeline_Despliegue DEBERÁ ejecutar la validación de contenido, la validación de metadatos y la verificación de tipos antes de publicar el Sitio_Web.

### Requirement 26: Seguridad

**User Story:** Como administrador del sitio, quiero que el sitio aplique las cabeceras de seguridad recomendadas, para proteger a los visitantes y la reputación de la marca.

#### Acceptance Criteria

1. EL Sitio_Web DEBERÁ servir todas las respuestas con las cabeceras `Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` y `Permissions-Policy`.
2. EL Sitio_Web DEBERÁ limitar la `Content-Security-Policy` a los orígenes propios y a los orígenes del Verificador_Antispam y de la herramienta de analítica.
3. EL Sitio_Web DEBERÁ almacenar las credenciales y claves fuera del repositorio, en variables de entorno o secretos de Cloudflare.
4. EL Sitio_Web DEBERÁ abrir los enlaces externos que se abren en una pestaña nueva con el atributo `rel="noopener noreferrer"`.
