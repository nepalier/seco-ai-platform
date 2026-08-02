/** Apply and verify the production MySQL schema and seed data. */
'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const mysql=require('mysql2/promise');

async function main(){
  const required=['DB_HOST','DB_PORT','DB_USER','DB_PASS'];
  for(const key of required)if(!process.env[key]||String(process.env[key]).startsWith('YOUR_'))throw new Error(`${key} must contain a real production credential.`);
  const connection=await mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT),user:process.env.DB_USER,password:process.env.DB_PASS,multipleStatements:true,connectTimeout:10000,ssl:process.env.DB_SSL==='true'?{rejectUnauthorized:true}:undefined});
  try{
    for(const filename of ['schema.sql','seed.sql']){const sql=await fs.readFile(path.resolve(__dirname,'..','database',filename),'utf8');await connection.query(sql);console.log(`Applied database/${filename}`);}
    const[rows]=await connection.query(`SELECT
      (SELECT COUNT(*) FROM seco_ai.users) AS users,
      (SELECT COUNT(*) FROM seco_ai.roles) AS roles,
      (SELECT COUNT(*) FROM seco_ai.knowledge_categories) AS knowledge_categories,
      (SELECT COUNT(*) FROM seco_ai.knowledge_documents) AS knowledge_documents,
      (SELECT COUNT(*) FROM seco_ai.chat_conversations) AS conversations`);
    console.log(JSON.stringify(rows[0]));
  }finally{await connection.end();}
}

main().catch(error=>{console.error(`Production database preparation failed: ${error.message}`);process.exitCode=1;});
