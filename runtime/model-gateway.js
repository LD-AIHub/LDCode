// LDCode 统一模型网关：Ollama + OpenAI-compatible providers。
// API Key 只从服务端环境变量读取，不返回给浏览器。
const fs = require('fs');
const path = require('path');
const REGISTRY = JSON.parse(fs.readFileSync(path.join(__dirname, 'providers.json'), 'utf8'));
function expandEnv(value) {
  return String(value || '').replace(/\$\{([A-Z0-9_]+)\}/g, (_, name) => process.env[name] || '');
}
function providerById(id) {
  const item = REGISTRY.providers.find((p) => p.id === id && p.enabled !== false);
  if (!item) throw new Error('未知或未启用的模型供应商：' + id);
  return item;
}
function resolveBaseURL(provider) {
  if (provider.id === 'custom-openai') return (process.env.LDCODE_CUSTOM_BASE_URL || '').replace(/\/+$/, '');
  return expandEnv(provider.baseURL).replace(/\/+$/, '');
}
function resolveKey(provider) { return provider.apiKeyEnv ? (process.env[provider.apiKeyEnv] || '') : ''; }
function publicProviders() {
  return REGISTRY.providers.map((p) => ({
    id:p.id,name:p.name,type:p.type,protocol:p.protocol,baseURL:p.id==='custom-openai'?'':p.baseURL,
    apiKeyEnv:p.apiKeyEnv,requiredEnv:p.requiredEnv||[],
    configured:p.protocol==='ollama-chat'?true:Boolean(resolveKey(p)&&resolveBaseURL(p)&&(p.requiredEnv||[]).every((name)=>Boolean(process.env[name]))),
    freeTier:p.freeTier,modelDiscovery:p.modelDiscovery,chatPath:p.chatPath,docs:p.docs||null
  }));
}
async function requestJSON(url, options = {}, timeoutMs = 60000) {
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {...options,signal:controller.signal});
    const raw = await response.text(); let data;
    try { data = raw ? JSON.parse(raw) : {}; } catch { data = {raw:raw.slice(0,2000)}; }
    if (!response.ok) {
      const message=data.error?.message||data.message||data.raw||response.statusText;
      throw new Error('上游 API '+response.status+'：'+String(message).slice(0,1000));
    }
    return data;
  } finally { clearTimeout(timer); }
}
async function listModels(providerId) {
  const p=providerById(providerId);
  if(p.protocol==='ollama-chat'){
    const data=await requestJSON(resolveBaseURL(p)+'/api/tags',{},5000);
    return (data.models||[]).map(m=>({id:m.name,name:m.name}));
  }
  const key=resolveKey(p),base=resolveBaseURL(p);
  if(!base) throw new Error('尚未设置供应商 Base URL');
  if(!key) throw new Error('尚未设置环境变量 '+p.apiKeyEnv);
  const data=await requestJSON(base+'/models',{headers:{Authorization:'Bearer '+key,Accept:'application/json'}},20000);
  return (data.data||data.models||[]).map(m=>({id:m.id||m.name,name:m.name||m.id,owned_by:m.owned_by||null})).filter(m=>m.id);
}
async function chat({providerId,model,messages,temperature=0.2,timeoutMs=60000}) {
  const p=providerById(providerId);
  if(!Array.isArray(messages)||!messages.length) throw new Error('messages 不能为空');
  if(!model) throw new Error('必须指定 modelId；请先从模型列表选择模型');
  if(p.protocol==='ollama-chat'){
    const data=await requestJSON(resolveBaseURL(p)+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,messages,stream:false,options:{temperature}})},timeoutMs);
    return data.message?.content||'';
  }
  const key=resolveKey(p),base=resolveBaseURL(p);
  if(!base) throw new Error('供应商 Base URL 未配置');
  if(!key) throw new Error('缺少 API Key 环境变量：'+p.apiKeyEnv);
  const data=await requestJSON(base+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify({model,messages,temperature,stream:false})},timeoutMs);
  return data.choices?.[0]?.message?.content||'';
}
async function status(providerId) {
  try { const models=await listModels(providerId); return {ok:true,modelCount:models.length}; }
  catch(error) { return {ok:false,error:error.message}; }
}
module.exports={REGISTRY,publicProviders,listModels,chat,status,providerById};
