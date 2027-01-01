import OpenAI from 'openai';
// Only expose fixed labels. SDK messages, response bodies, URLs and headers may contain secrets.
const http = {
  400: ['BAD_REQUEST','检查模型 ID、Responses API 及严格 JSON Schema 支持。'],
  401: ['AUTH_FAILED','检查密钥是否有效、是否属于当前网关。'],
  402: ['BILLING_REQUIRED','核对密钥所属团队的余额、预算和模型免费资格。'],
  403: ['ACCESS_DENIED','检查项目权限、模型访问策略及地区限制。'],
  404: ['NOT_FOUND','检查网关地址和完整模型 ID。'],
  408: ['TIMEOUT','网关请求超时，请检查服务状态。'],
  422: ['INVALID_PARAMETERS','检查模型参数与 JSON Schema 兼容性。'],
  429: ['RATE_LIMITED','检查每分钟调用限制和配额，稍后重试。']
};
const local = {
  PROVIDER_NOT_CONFIGURED: ['configuration','核对 OPENAI_API_KEY、OPENAI_MODEL 和 OPENAI_BASE_URL。'],
  MODEL_REFUSAL: ['response','模型拒绝返回测试内容。'],
  INCOMPLETE_RESPONSE: ['response','响应未完成，请检查模型输出限制。'],
  INVALID_MODEL_OUTPUT: ['response','没有完整的 output_text，请检查 Responses API 兼容性。'],
  INVALID_SCHEMA: ['validation','返回的 JSON 不符合测试 Schema。'],
  CHECK_FALSE: ['validation','已收到 JSON，但 ok 的值为 false。']
};
const safeCodes = new Set(['invalid_api_key','invalid_request_error','invalid_json_schema','invalid_schema',
  'invalid_model','model_not_found','model_not_available','insufficient_quota','insufficient_credits',
  'rate_limit_exceeded','unsupported_parameter','unsupported_value','permission_denied','authentication_error',
  'provider_error','no_available_provider','no_providers_available','forbidden']);
const tlsCodes = new Set(['CERT_REVOKED','CERT_HAS_EXPIRED','CERT_NOT_YET_VALID','ERR_TLS_CERT_ALTNAME_INVALID',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','SELF_SIGNED_CERT_IN_CHAIN',
  'DEPTH_ZERO_SELF_SIGNED_CERT','UNABLE_TO_GET_ISSUER_CERT']);
const networkCodes = new Set(['ENOTFOUND','EAI_AGAIN','ECONNRESET','ECONNREFUSED','ETIMEDOUT',
  'UND_ERR_CONNECT_TIMEOUT','UND_ERR_SOCKET',...tlsCodes]);
export function diagnoseCheck(error) {
  const status = error?.status;
  if (Number.isInteger(status) && status >= 400 && status <= 599) {
    const [code,hint] = http[status] ?? (status >= 500
      ? ['UPSTREAM_ERROR','网关或上游服务异常，请核对请求记录。']
      : ['HTTP_ERROR','查看网关请求记录。']);
    const providerCode = [error.code,error.error?.code,error.error?.type,error.type].find(c=>safeCodes.has(c));
    return {ok:false,stage:'gateway',status,code,providerCode,hint};
  }
  if (typeof error?.code === 'string' && Object.hasOwn(local,error.code)) {
    const [stage,hint] = local[error.code];
    return {ok:false,stage,code:error.code,hint};
  }
  if (error instanceof SyntaxError)
    return {ok:false,stage:'response',code:'INVALID_JSON',hint:'响应无法解析为 JSON，请检查模型结构化输出支持。'};
  const reason = [error?.code,error?.cause?.code,error?.cause?.cause?.code].find(c=>networkCodes.has(c));
  if (tlsCodes.has(reason))
    return {ok:false,stage:'network',code:'TLS_ERROR',reason,
      hint:'证书验证失败。请检查系统时间及代理的 HTTPS 检查设置，换可信网络复测。请勿关闭证书校验。'};
  // SDK error subclasses can all report name === "Error".
  const timeout = error instanceof OpenAI.APIConnectionTimeoutError || error instanceof OpenAI.APIUserAbortError
    || ['APIConnectionTimeoutError','APIUserAbortError','TimeoutError','AbortError'].includes(error?.name)
    || ['ETIMEDOUT','UND_ERR_CONNECT_TIMEOUT'].includes(reason);
  if (reason || timeout || error instanceof OpenAI.APIConnectionError || error?.name === 'APIConnectionError')
    return {ok:false,stage:'network',code:timeout?'TIMEOUT':'NETWORK_ERROR',reason,
      hint:timeout?'请求超时或被中止。检查耗时是否接近 20 秒，并对照网关请求记录。':'检查网络、DNS、代理和证书。'};
  if (error instanceof TypeError)
    return {ok:false,stage:'check',code:'TYPE_ERROR',hint:'检查本地构建与 SDK 版本，确认响应结构兼容。'};
  if (error instanceof OpenAI.OpenAIError)
    return {ok:false,stage:'check',code:'SDK_ERROR',hint:'SDK 未提供可识别的 HTTP 状态，请检查 SDK 版本及网关记录。'};
  return {ok:false,stage:'check',code:'UNKNOWN_ERROR',hint:'未取得明确错误码，请对照 Vercel 请求记录和本地 SDK 版本。'};
}
