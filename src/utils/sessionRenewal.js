// Reglas para renovar la sesión cuando el token de acceso vence (las usa el interceptor de api/index.js).
// Funciones puras, sin Vue ni axios, para poder probarlas con node --test.

const REFRESH_URL = "login/refresh/";
const AUTH_URLS = ["login/", REFRESH_URL, "logout/"];

const relativeUrl = (config) => String(config?.url || "").replace(/^\/?(api\/v\d\/)?/, "");

// 401 de simplejwt por token vencido o inválido.
export function isExpiredTokenError(error) {
  return error?.response?.status === 401 && error.response.data?.code === "token_not_valid";
}

// Se reintenta una sola vez y nunca las rutas de login/refresh/logout (evita bucles).
export function canRetryWithNewToken(config) {
  if (!config || config._retriedWithNewToken) return false;
  return !AUTH_URLS.includes(relativeUrl(config));
}

export function isRefreshRequest(config) {
  return relativeUrl(config) === REFRESH_URL;
}

// El servidor rechazó el refresh (vencido, inválido o usuario desactivado). Sin respuesta o con un 5xx
// (corte de red, reinicio por despliegue) la sesión sigue siendo válida y no debe cerrarse.
export function isRefreshRejected(error) {
  return [400, 401, 403].includes(error?.response?.status);
}

// Devuelve una función que ejecuta `task` una sola vez aunque la llamen varias peticiones a la vez;
// todas esperan el mismo resultado. Al terminar, la siguiente llamada vuelve a ejecutarla.
export function createSingleFlight(task) {
  let inFlight = null;
  return () => {
    if (!inFlight) {
      inFlight = Promise.resolve()
        .then(task)
        .finally(() => {
          inFlight = null;
        });
    }
    return inFlight;
  };
}
