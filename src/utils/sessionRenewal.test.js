import test from "node:test";
import assert from "node:assert/strict";
import { canRetryWithNewToken, createSingleFlight, isExpiredTokenError, isRefreshRejected, isRefreshRequest } from "./sessionRenewal.js";

test("detecta solo el 401 de token vencido", () => {
  assert.equal(isExpiredTokenError({ response: { status: 401, data: { code: "token_not_valid" } } }), true);
  assert.equal(isExpiredTokenError({ response: { status: 401, data: { code: "not_authenticated" } } }), false);
  assert.equal(isExpiredTokenError({ response: { status: 403, data: { code: "token_not_valid" } } }), false);
  assert.equal(isExpiredTokenError({}), false);
});

test("reintenta una sola vez y nunca login, refresh ni logout", () => {
  assert.equal(canRetryWithNewToken({ url: "tables/" }), true);
  assert.equal(canRetryWithNewToken({ url: "tables/", _retriedWithNewToken: true }), false);
  for (const url of ["login/", "login/refresh/", "logout/", "/api/v1/login/refresh/"]) {
    assert.equal(canRetryWithNewToken({ url }), false, url);
  }
  assert.equal(canRetryWithNewToken(undefined), false);
});

test("varias peticiones vencidas a la vez renuevan una sola vez", async () => {
  let calls = 0;
  const renew = createSingleFlight(async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 10));
    return true;
  });
  const results = await Promise.all([renew(), renew(), renew()]);
  assert.deepEqual(results, [true, true, true]);
  assert.equal(calls, 1);
  await renew();
  assert.equal(calls, 2); // terminada la anterior, se puede volver a renovar
});

test("solo un rechazo del servidor termina la sesión; un corte de red o un 5xx no", () => {
  for (const status of [400, 401, 403]) assert.equal(isRefreshRejected({ response: { status } }), true, String(status));
  for (const status of [429, 500, 502, 503]) assert.equal(isRefreshRejected({ response: { status } }), false, String(status));
  assert.equal(isRefreshRejected({ code: "ERR_NETWORK" }), false);
});

test("reconoce la petición de refresh", () => {
  assert.equal(isRefreshRequest({ url: "login/refresh/" }), true);
  assert.equal(isRefreshRequest({ url: "login/" }), false);
  assert.equal(isRefreshRequest(undefined), false);
});
