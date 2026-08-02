/** Dependency-free token estimation and context trimming. @module services/TokenCounter */
const {aiConfig}=require('../config/ai');
/** Estimate tokens conservatively at four characters per token. */ function countTokens(text){return Math.ceil(String(text||'').length/4);}
/** Keep ten recent messages within the context token limit. */ function trimMessages(messages,maxTokens=aiConfig.contextTokens){const selected=[];let used=0;for(const message of messages.slice(-10).reverse()){const tokens=countTokens(message.message||message.content);if(used+tokens>maxTokens)continue;selected.unshift(message);used+=tokens;}return selected;}
module.exports={countTokens,trimMessages};
