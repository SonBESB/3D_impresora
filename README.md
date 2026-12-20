# Taller3D — Calculadora e inventario de impresión 3D (Chile)

Aplicación web estática (sin backend, sin build, sin dependencias) para
estimar el costo real y el precio de venta de piezas impresas en 3D, y
llevar un inventario de impresoras, filamento/resina y herramientas.
Pensada para makers y pequeños vendedores en Chile: todo en pesos
chilenos (CLP), con tarifa eléctrica, depreciación de impresora y mano
de obra como factores explícitos.

## Uso

Abre `index.html` en el navegador, o publícala como sitio estático
(GitHub Pages, Netlify, Vercel, etc.). No requiere servidor ni build.

¿Primera vez usándola? Mira la **[guía de uso paso a paso](guia/index.html)**,
con capturas reales de cada pantalla.

## Secciones

- **Calculadora**: material (filamento o resina), tiempo de impresión,
  electricidad, depreciación de la impresora, mantención, mano de obra,
  tasa de fallas, costos extra, margen y comisión de plataforma de
  venta. Muestra el desglose completo, el precio sugerido, la ganancia
  neta, el precio por gramo/ml y la **ganancia por hora de impresora**
  (para comparar qué proyectos realmente conviene imprimir).
- **Dashboard**: estadísticas generales (trabajos, horas, ingresos y
  ganancia totales), ranking de filamento/resina más usados, horas por
  impresora frente a su vida útil con semáforo de mantención (al día /
  pronto / atrasada), historial completo de trabajos registrados,
  **alertas de stock bajo** y un bloque de **ventas reales** (ingresos,
  costo y ganancia calculados solo con lo que efectivamente vendiste,
  no con estimaciones).
- **Impresoras**: FDM o resina, con foto, marca/modelo, potencia, valor
  de compra, vida útil estimada e intervalo de mantención — estos datos
  alimentan directamente la calculadora y el Dashboard. Se pueden
  agregar escribiendo los datos a mano o eligiendo un modelo desde el
  **catálogo de impresoras del mercado** (Creality, Prusa, Bambu Lab,
  Anycubic, Elegoo), que precarga tipo y potencia de referencia.
- **Filamento y resina**: stock por color y marca, con precio por kg o
  por litro según el tipo. Se descuenta solo al registrar un trabajo
  realizado. Filtro por tipo (PLA/ABS/PETG/TPU/Resina/Otro) y **alerta
  de stock bajo** configurable por material (avisa en el Dashboard y
  con un punto en las pestañas cuando el stock cae bajo tu umbral).
- **Herramientas y accesorios**: lo que usas junto a la impresora
  (espátulas, boquillas de repuesto, guantes, etc.).
- **Cotizaciones**: el botón **"Cotización para cliente"** genera y
  guarda automáticamente una cotización numerada, con un formato
  pensado para el cliente (sin mostrarle tu desglose interno de
  costos): nombre de tu taller, número correlativo, fecha de emisión y
  de vencimiento, cliente (opcional) y el total. Configura los datos de
  tu taller con el botón 🏪 (arriba a la derecha). Todas las
  cotizaciones generadas o guardadas con "Guardar cotización" quedan en
  el historial de esta pestaña — puedes volver a cargarlas en la
  calculadora, reimprimirlas o eliminarlas.
- **Redondeo de precio**: en "8. Precio de venta" puedes pedir que el
  precio final se redondee hacia arriba a $100, $500 o $1.000 más
  cercano (ej: $12.393 → $13.000 con redondeo a $1.000), para cobrar
  siempre un número cerrado sin perder margen.
- **Registrar trabajo realizado**: cuando una impresión fue real (no
  solo un cálculo), este botón en la calculadora descuenta el material
  usado del stock y suma las horas a la impresora elegida — así el
  Dashboard refleja uso real, no solo cotizaciones.
- **Marcar como vendido**: en el historial del Dashboard, registra el
  precio real que cobraste, la fecha, el comprador y el medio de pago.
  Genera un **comprobante interno imprimible** — pensado solo como
  registro propio o respaldo informal para el cliente. **No es una
  boleta ni un documento tributario válido ante el SII.**

## Cómo guarda tus datos

Impresoras, materiales, herramientas, cotizaciones e historial de
trabajos se guardan en una base de datos en la nube (Supabase), **compartida
entre todos los dispositivos** que entren con la clave de acceso. Esto
significa:

- Lo que agregas o modificas desde un computador o celular aparece de
  inmediato en cualquier otro dispositivo que abra la app.
- La app pide una **clave de acceso** la primera vez que se abre en cada
  dispositivo (se recuerda después, en ese navegador).
- Requiere conexión a internet para funcionar — no es una app offline.
- Usa el botón ⚙ (arriba a la derecha) → **Exportar datos** para tener
  además tu propia copia de respaldo en un archivo JSON, y las opciones
  de **importar** para restaurarla o combinarla si lo necesitas.

Nota de seguridad: la clave de acceso es una protección simple pensada
para un taller pequeño, no un sistema de autenticación completo. No
compartas el enlace ni la clave fuera del círculo de confianza del
taller.

Las fotos de impresoras y materiales se comprimen en el navegador antes
de guardarse, para no ocupar demasiado espacio.

## Tema claro/oscuro

Sigue el tema del sistema por defecto; el botón 🌙/☀ en la parte
superior permite forzar un tema específico, que se recuerda en este
navegador.

## Fórmulas

- **Material**: `peso_g × (1 + merma%) / 1000 × precio_CLP_por_kg`
  (la misma fórmula sirve para resina usando ml y CLP/L).
- **Electricidad**: `potencia_W / 1000 × horas × tarifa_CLP_kWh`.
- **Depreciación**: `valor_impresora / vida_útil_horas × horas_impresión`.
- **Mantención**: `gasto_mensual / horas_uso_mensual × horas_impresión`.
- **Ajuste por fallas**: el costo directo se divide por
  `(1 − tasa_fallas%)`, repartiendo el costo de las piezas que fallan
  entre las que sí se venden.
- **Precio de venta**: costo total × `(1 + margen%)`, y si hay comisión
  de plataforma, se divide por `(1 − comisión%)` para que el margen se
  mantenga después de la comisión (no se suma aparte).

## Nota

Es una herramienta de referencia. Verifica siempre tu tarifa eléctrica
real (varía por distribuidora, comuna y bloque de consumo) y ajusta los
porcentajes a tu caso. No constituye asesoría tributaria ni contable.
