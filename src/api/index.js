import axios from "axios";
import { useUserStore } from "@/store/modules/user";
import { sleep } from "@/utils";
import { createDiscreteApi } from "naive-ui";
import { trackRequest, trackResponse, trackError } from "@/version/updateBarrier";
import { addContractHeader, noteContractResponse } from "@/version/clientContract";
import { canRetryWithNewToken, createSingleFlight, isExpiredTokenError, isRefreshRequest } from "@/utils/sessionRenewal";

const { message } = createDiscreteApi(["message"]);

// Instancia para la v1 de la api.
export const http = axios.create({
  baseURL: `${import.meta.env.VITE_APP_URL}/api/v1/`,
});

// Instancia para la v2 de la api.
export const httpV2 = axios.create({
  baseURL: `${import.meta.env.VITE_APP_URL}/api/v2/`,
});

// --- Renovación de sesión ---------------------------------------------------------------------
// El token de acceso vence a las 5 h y antes solo se renovaba al cambiar de pantalla: quien se
// quedaba en Mesas o en Cobro más tiempo era expulsado al hacer cualquier acción ("se desconecta
// de la nada"). Ahora, ante un 401 por token vencido, se renueva con el refresh y se reintenta,
// con una sola renovación aunque fallen varias peticiones a la vez.
const renewSessionOnce = createSingleFlight(async () => {
  const userStore = useUserStore();
  const renewed = await userStore.updateToken();
  // Avisa una sola vez, y solo si la sesión terminó de verdad: con un corte de red sigue abierta.
  if (!renewed && !userStore.isAuthenticated) notifySessionExpired();
  return renewed;
});

function notifySessionExpired() {
  showToast("warning", "Tu sesión expiró. Inicia sesión nuevamente.");
  import("@/router")
    .then(({ default: router }) => router.push({ name: "Login" }))
    .catch(() => {});
}

// Renueva y reintenta la petición. El propio refresh no pasa por aquí: lo resuelve updateToken.
async function retryWithRenewedSession(instance, error) {
  const userStore = useUserStore();
  const config = error.config;
  if (canRetryWithNewToken(config)) {
    const renewed = await renewSessionOnce();
    if (renewed && userStore.token) {
      config._retriedWithNewToken = true;
      config.headers = { ...(config.headers || {}), Authorization: `Bearer ${userStore.token}` };
      return instance(config);
    }
  } else if (userStore.isAuthenticated) {
    // El token recién renovado tampoco sirve (o falló el logout): no hay sesión que conservar.
    userStore.logout();
    notifySessionExpired();
  }
  return Promise.reject(error);
}

// Función para configurar interceptores en una instancia.
export function setupInterceptors(instance) {
  // Interceptor de solicitud.
  instance.interceptors.request.use((request) => {
    const userStore = useUserStore();
    const token = userStore.token || localStorage.getItem("token");
    if (token) {
      request.headers.Authorization = `Bearer ${token}`;
    }
    // Contrato web/API, solo si el backend lo anunció (HU-FLZ-ACT-010).
    addContractHeader(request);
    // Vigila escrituras para no actualizar mientras se guardan (HU-FLZ-ACT-006).
    return trackRequest(request);
  });

  // Interceptor de respuesta.
  instance.interceptors.response.use(
    async (response) => {
      trackResponse(response);
      noteContractResponse(response);
      // eslint-disable-next-line no-undef
      if (import.meta.env.NODE_ENV === "development") {
        await sleep();
      }
      return response;
    },
    async function (error) {
      // Cierra la escritura vigilada antes de cualquier reintento (HU-FLZ-ACT-006).
      trackError(error);
      // Si la petición fue cancelada intencionalmente (ej. AbortController al teclear en un buscador), NO es un error de conexión
      if (
        axios.isCancel(error) ||
        error?.name === "CanceledError" ||
        error?.code === "ERR_CANCELED"
      ) {
        return Promise.reject(error);
      }

      // Versión incompatible con la API (HU-FLZ-ACT-010): el servidor no escribió nada y el aviso
      // obligatorio explica qué hacer; no se muestra además un error genérico.
      if (noteContractResponse(error.response)) {
        return Promise.reject(error);
      }

      // Token vencido: renovar la sesión y reintentar (antes cerraba la sesión de inmediato).
      if (isExpiredTokenError(error)) {
        if (isRefreshRequest(error.config)) return Promise.reject(error);
        return retryWithRenewedSession(instance, error);
      }

      // Las pantallas que muestran su propio mensaje (p. ej. anulaciones) evitan
      // el toast genérico del interceptor y el duplicado de "code: ...".
      if (error.config?.skipGlobalError) {
        return Promise.reject(error);
      }

      // Si no hay respuesta (Servidor caído o error de red)
      if (!error.response) {
        showToast("error", "No se pudo conectar con el servidor. Revise su conexión.");
        return Promise.reject(error);
      }

      if (error.response.status === 500) {
        // Interceptor específico para Errores 500
        showToast(
          "error",
          "Error 500: Error interno del servidor. Por favor, contacte a soporte técnico."
        );
        return Promise.reject(error);
      } else {
        if (error.response.status !== 404 && error.response.status !== 423) {
          if (
            error.response?.data &&
            !error.response.headers["content-type"]?.includes("text/html")
          ) {
            await handleServerError(error.response?.data);
          }
        }

        return Promise.reject(error);
      }
    },
  );
}

// Configurar interceptores para ambas instancias.
setupInterceptors(http);
setupInterceptors(httpV2);

// Funciones auxiliares
/**
 * Handles various server-side error response formats
 * Supports: string, array of messages, nested error objects, etc.
 *
 * @param errorData - Error payload returned by the server
 */
async function handleServerError(errorData) {
  console.log(errorData);
  if (!errorData) {
    showToast("error", "Ocurrió un error inesperado.");
    return;
  }

  if (typeof errorData === "string") {
    showToast("error", errorData);
    return;
  }

  if (Array.isArray(errorData)) {
    errorData.forEach((err) => showToast("error", String(err)));
    return;
  }

  if (typeof errorData === "object") {
    const data = errorData;

    const extractMessages = (obj, keyPath = "") => {
      if (typeof obj === "string") {
        const prefix = keyPath ? `${keyPath}: ` : "";
        showToast("error", `${prefix}${obj}`);
      } else if (Array.isArray(obj)) {
        obj.forEach((item) => extractMessages(item, keyPath));
      } else if (typeof obj === "object" && obj !== null) {
        Object.entries(obj).forEach(([key, val]) => {
          const nextKeyPath = keyPath ? `${keyPath}.${key}` : key;
          extractMessages(val, nextKeyPath);
        });
      }
    };

    if (data.errors) {
      extractMessages(data.errors);
    } else if (data.detail && Array.isArray(data.detail)) {
      data.detail.forEach((msg) => {
        showToast(
          "error",
          typeof msg === "string" ? msg : String(msg?.["msg"] || msg),
        );
      });
    } else {
      extractMessages(data);
    }
    return;
  }

  showToast("error", "Error desconocido.");
}

/**
 * Displays a toast notification using PrimeVue's toast event bus
 *
 * @param severity - Notification type: success, info, warn, error
 * @param detail - Main message to display
 */
function showToast(severity = "info", detail = "") {
  message.create(detail, { type: severity });
}
