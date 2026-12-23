// Optional Linux Node-API probe for trace-graph-benchmark.mjs. Build locally:
// cc -O2 -shared -fPIC -I"$NODE_INCLUDE" tools/trace-clock.c -o .cache/trace-clock.node
#include <node_api.h>
#include <time.h>

static napi_value thread_ms(napi_env env, napi_callback_info info) {
  (void)info;
  struct timespec now;
  napi_value result;
  if (clock_gettime(CLOCK_THREAD_CPUTIME_ID, &now) != 0 ||
      napi_create_double(env, now.tv_sec * 1000.0 + now.tv_nsec / 1e6, &result) != napi_ok) {
    napi_throw_error(env, NULL, "Cannot sample thread CPU time");
    return NULL;
  }
  return result;
}

NAPI_MODULE_INIT() {
  (void)exports;
  napi_value fn;
  if (napi_create_function(env, "threadMs", NAPI_AUTO_LENGTH, thread_ms, NULL, &fn) != napi_ok) {
    napi_throw_error(env, NULL, "Cannot create thread clock");
    return NULL;
  }
  return fn;
}
