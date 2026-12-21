// Reglas para renovar la sesión cuando el token de acceso vence (las usa el interceptor de api/index.js).
// Funciones puras, sin Vue ni axios, para poder probarlas con node --test.

const AUTH_URLS = ["login/", "login/refresh/", "logout/"];

// 401 de simplejwt por token vencido o inválido.
export function isExpiredTokenError(error) {
  return error?.response?.status === 401 && error.response.data?.code === "token_not_valid";
}

// Se reintenta una sola vez y nunca las rutas de login/refresh/logout (evita bucles).
export function canRetryWithNewToken(config) {
  if (!config || config._retriedWithNewToken) return false;
  const url = String(config.url || "").replace(/^\/?(api\/v\d\/)?/, "");
  return !AUTH_URLS.includes(url);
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
