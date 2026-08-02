/** Configurable estimated cost calculator in USD. @module services/CostCalculator */
const rates={openai:{input:Number(process.env.OPENAI_INPUT_COST_PER_M||0.15),output:Number(process.env.OPENAI_OUTPUT_COST_PER_M||0.6)},gemini:{input:Number(process.env.GEMINI_INPUT_COST_PER_M||0.3),output:Number(process.env.GEMINI_OUTPUT_COST_PER_M||2.5)},claude:{input:Number(process.env.CLAUDE_INPUT_COST_PER_M||0.8),output:Number(process.env.CLAUDE_OUTPUT_COST_PER_M||4)}};
/** Calculate cost from token usage. */ function calculateCost(provider,promptTokens,completionTokens){const r=rates[provider]||{input:0,output:0};return Number(((promptTokens*r.input+completionTokens*r.output)/1e6).toFixed(8));}
module.exports={calculateCost};
