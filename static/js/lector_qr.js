// Lectura del QR del carné con la cámara (HU02) y por código escrito a mano (HU03).
(function () {
  const resultado = document.getElementById("resultado");
  const btnIniciar = document.getElementById("btnIniciar");
  const btnDetener = document.getElementById("btnDetener");
  // Solo se buscan códigos QR y, si el navegador lo tiene (Chrome/Edge), se usa su lector nativo,
  // que es más rápido y tolera mejor el desenfoque. Si no, se usa el de la librería.
  const lector = new Html5Qrcode("lector", {
    formatsToSupport: typeof Html5QrcodeSupportedFormats !== "undefined" ? [Html5QrcodeSupportedFormats.QR_CODE] : undefined,
    experimentalFeatures: { useBarCodeDetectorIfSupported: true },
    verbose: false,
  });
  // Área de lectura: el 80 % del lado menor de la imagen, en vez de un cuadro fijo de 250 px.
  const areaLectura = (ancho, alto) => {
    const lado = Math.floor(Math.min(ancho, alto) * 0.8);
    return { width: lado, height: lado };
  };
  // Lector de apoyo: cada ~0,3 s toma la imagen de la cámara a resolución completa (1280 × 720),
  // recorta la zona central y la decodifica a tamaño real y ampliada al doble, en escala de grises
  // y con más contraste. Así se leen QR pequeños o lejanos que el lector principal no alcanza,
  // porque este reduce la imagen al tamaño en que se ve en pantalla. Usa el mismo decodificador
  // de html5-qrcode, sin librerías nuevas. Si cualquiera de los dos lee, gana el primero.
  const contenedorAux = document.createElement("div");
  contenedorAux.id = "lector-aux";
  contenedorAux.setAttribute("aria-hidden", "true");
  contenedorAux.style.cssText = "position:absolute;left:-10000px;top:0;width:640px;height:480px;overflow:hidden;";
  document.body.appendChild(contenedorAux);
  const lectorAux = new Html5Qrcode("lector-aux", {
    formatsToSupport: typeof Html5QrcodeSupportedFormats !== "undefined" ? [Html5QrcodeSupportedFormats.QR_CODE] : undefined,
    verbose: false,
  });
  const lienzo = document.createElement("canvas");
  const ctxLienzo = lienzo.getContext("2d", { willReadFrequently: true });
  const ESCALAS = [1, 2];
  let temporizadorAux = null;
  let auxOcupado = false;
  let intentoAux = 0;

  function capturarZonaCentral(escala) {
    const video = document.querySelector("#lector video");
    if (!video || video.readyState < 2 || !video.videoWidth) return null;
    const lado = Math.floor(Math.min(video.videoWidth, video.videoHeight) * 0.9);
    const sx = Math.floor((video.videoWidth - lado) / 2);
    const sy = Math.floor((video.videoHeight - lado) / 2);
    lienzo.width = lado * escala;
    lienzo.height = lado * escala;
    ctxLienzo.filter = "grayscale(1) contrast(1.4)";
    ctxLienzo.imageSmoothingEnabled = true;
    ctxLienzo.drawImage(video, sx, sy, lado, lado, 0, 0, lienzo.width, lienzo.height);
    return lienzo;
  }

  // Decodificador interno de html5-qrcode (el mismo que usa para leer imágenes). Si una versión
  // futura de la librería no lo expone, el lector de apoyo simplemente no se activa.
  const decodificadorAux = lectorAux.qrcode && typeof lectorAux.qrcode.decodeRobustlyAsync === "function" ? lectorAux.qrcode : null;

  async function intentarLecturaAux() {
    if (!decodificadorAux || auxOcupado || procesando || document.hidden || !lector.isScanning) return;
    auxOcupado = true;
    try {
      const escala = ESCALAS[intentoAux++ % ESCALAS.length];
      const imagen = capturarZonaCentral(escala);
      if (!imagen) return;
      const resultadoAux = await decodificadorAux.decodeRobustlyAsync(imagen);
      if (resultadoAux && resultadoAux.text && lector.isScanning) alLeer(resultadoAux.text);
    } catch (e) {
      // Sin QR en este fotograma: se intenta en el siguiente.
    } finally {
      auxOcupado = false;
    }
  }

  function iniciarLectorAux() {
    detenerLectorAux();
    temporizadorAux = setInterval(intentarLecturaAux, 300);
  }

  function detenerLectorAux() {
    if (temporizadorAux) clearInterval(temporizadorAux);
    temporizadorAux = null;
  }

  let ultimoTexto = "";
  let ultimoMomento = 0;
  let procesando = false;

  const ESTILOS = {
    registrado: "aviso aviso-info",
    nuevo: "aviso aviso-info",
    pendiente: "aviso aviso-warn",
    inactivo: "aviso aviso-error",
    vencido: "aviso aviso-error",
    no_valido_sga: "aviso aviso-error",
    qr_no_valido: "aviso aviso-error",
    codigo_no_valido: "aviso aviso-error",
    error: "aviso aviso-error",
  };

  function texto(valor) {
    const span = document.createElement("span");
    span.textContent = valor ?? "—";
    return span.innerHTML;
  }

  function mostrar(datos, milisegundos) {
    const clase = ESTILOS[datos.estado] || "aviso aviso-info";
    let html = `<div class="${clase} mb-3">${texto(datos.mensaje)}</div>`;
    if (datos.estudiante) {
      html += `
        <dl class="row mb-0 small">
          <dt class="col-5">Nombre</dt><dd class="col-7">${texto(datos.estudiante.nombre)}</dd>
          <dt class="col-5">Cédula</dt><dd class="col-7">${texto(datos.estudiante.cedula)}</dd>
          <dt class="col-5">Carrera</dt><dd class="col-7">${texto(datos.estudiante.carrera)}</dd>
          <dt class="col-5">Código del carné</dt><dd class="col-7">${texto(datos.carnet.codigo)}</dd>
          <dt class="col-5">Estado del carné</dt><dd class="col-7">${texto(datos.carnet.estado_registro)}</dd>
        </dl>`;
    }
    // Tiempo de respuesta del servidor, útil para medir el RNF04 (CP55).
    html += `<p class="small text-muted-epp mt-3 mb-0">Identificado en ${milisegundos} ms</p>`;
    resultado.innerHTML = html;
    // Aviso para la detección de EPP (HU06): solo se habilita con un estudiante identificado.
    document.dispatchEvent(new CustomEvent("epp:identificacion", { detail: datos }));
  }

  // datos: { qr: "..." } cuando lee la cámara, o { codigo: "..." } cuando se escribe a mano.
  async function enviar(datosEnvio) {
    const inicio = performance.now();
    procesando = true;
    try {
      const respuesta = await fetch(window.EPP.urlIdentificar, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": window.EPP.csrf },
        body: JSON.stringify(datosEnvio),
      });
      const datos = await respuesta.json();
      mostrar(datos, Math.round(performance.now() - inicio));
    } catch (e) {
      mostrar({ estado: "error", mensaje: "No se pudo comunicar con el servidor." }, Math.round(performance.now() - inicio));
    } finally {
      procesando = false;
    }
  }

  function alLeer(textoQR) {
    // Evita procesar el mismo QR varias veces seguidas (la cámara lo lee muchas veces por segundo).
    const ahora = Date.now();
    if (procesando || (textoQR === ultimoTexto && ahora - ultimoMomento < 4000)) return;
    ultimoTexto = textoQR;
    ultimoMomento = ahora;
    enviar({ qr: textoQR });
  }

  // HU03: ingreso manual del código impreso en el carné.
  const formCodigo = document.getElementById("formCodigo");
  const codigoManual = document.getElementById("codigoManual");
  formCodigo.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (procesando) return;
    await enviar({ codigo: codigoManual.value });
    codigoManual.select();
  });

  btnIniciar.addEventListener("click", async () => {
    try {
      await lector.start(
        { facingMode: "user" },
        {
          fps: 15,
          qrbox: areaLectura,
          // 1280 × 720, igual que la detección de EPP: más píxeles permiten leer el QR desde más lejos.
          videoConstraints: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        },
        alLeer,
        () => {}
      );
      btnIniciar.disabled = true;
      btnDetener.disabled = false;
      iniciarLectorAux();
    } catch (e) {
      resultado.innerHTML = `<div class="aviso aviso-error">No se pudo acceder a la cámara. Revise que el navegador tenga permiso.</div>`;
    }
  });

  async function detenerLector() {
    detenerLectorAux();
    if (lector.isScanning) await lector.stop();
    btnIniciar.disabled = false;
    btnDetener.disabled = true;
  }

  btnDetener.addEventListener("click", detenerLector);

  // La detección de EPP (HU06) usa la misma cámara: primero se apaga el lector de QR.
  window.EPP.detenerLector = detenerLector;
})();
