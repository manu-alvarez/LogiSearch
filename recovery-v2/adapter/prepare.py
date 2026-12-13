from pathlib import Path
import re
p=Path(__file__).resolve().parents[1]
src=(p/'assets/upstream-index.js').read_text()
a=src.index('function vY()')
b=src.index('function jY()',a)
assert src[a:b].count('async function OY(')==1
# Delete—not just disable—the original browser-side provider/credential path.
src=src[:a]+'''const backendLogi = () => import("./logisearch-gateway-client.js");
async function OY(prompt) { return (await (await backendLogi()).gateway("generate",{prompt})).text; }
'''+src[b:]
a=src.index('async function MY('); b=src.index('async function NY(',a)
assert 'https://api.tavily.com/search' in src[a:b]
src=src[:a]+'''async function MY(query,maxResults=5) {
  return (await backendLogi()).gateway("search",{query,maxResults});
}
'''+src[b:]
# A v2 automation check must identify actual integrations, not provider labels.
start=src.rindex('(()=>{let e=[];e.push(`AI_PROVIDER_KEYS`)')
end=src.index('(0,js.createRoot)',start)
assert src[end-1]==','
src=src[:start]+src[end:]
start=src.index('i=`https://image.pollinations.ai/prompt/')
start=src.rindex('r=Math.floor(Math.random()*1e6),',0,start)
end=src.index(',a(i)',start)
assert 'await new Promise' in src[start:end]
src=src[:start]+'i=await (await backendLogi()).gateway("image",{prompt:t})'+src[end:].replace(',a(i)',';a(i)',1)
assert 'image.pollinations.ai/prompt' not in src
assert all(h not in src for h in ('api.tavily.com/search','generativelanguage.googleapis.com','api.groq.com/openai','openrouter.ai/api/v1/chat/completions','VITE_GEMINI_API_KEY'))
assert all(x in src for x in ('Container Tracker','Vessel Tracker','Estudio Creativo','Calculadora CBM'))
a=src.index('async function VY(e)')
b=src.index('var UY=',a)
src=src[:a]+'async function VY(e){return (await (await backendLogi()).gateway("answer",{query:e,prompt:"Modo experto de logística, transporte y comercio internacional. Si la consulta no pertenece a esta temática, explica brevemente el alcance. Distingue normativa de recomendaciones y no supongas tarifas en directo. Consulta: "+e})).text}\nasync function HY(e){return (await (await backendLogi()).gateway("answer",{query:e,prompt:"Modo de búsqueda general. Responde la pregunta con precisión y separa los hechos sustentados de lo que no se pudo comprobar. Consulta: "+e})).text}'+src[b:]
src=src.replace('Gemini 2.0 + Tavily + Local Storage','Workers AI + Tavily + historial local')
src=src.replace('Estimación basada en tarifas de mercado actuales. Los precios finales pueden variar según el transportista y las condiciones del envío.','Estimación orientativa con valores de referencia; no es una cotización en tiempo real. Confirma los importes con el transportista.')
(p/'assets/index-logisearch-v2-gateway.js').write_text(src)
h=(p/'upstream-index.html').read_text()
h=h[:h.index('<body>')]+'''<body>
  <div id="root"></div>
  <noscript>Activa JavaScript para usar LogiSearch.</noscript>
</body></html>
'''
h=h.replace('./assets/index-D0HUd76o.js','./assets/index-logisearch-v2-gateway.js')
h=h.replace(' content="https://msbross.me/app/logisearch"',' content="https://manuelalvarez.dev/apps/logisearch/"')
h=re.sub(r'^.*(?:og:image|twitter:image).*$','',h,flags=re.M)
h=h.replace('</head>','<script src="./runtime-config.js"></script>\n</head>')
h=h.replace('<title>','<meta name="robots" content="noindex" />\n  <title>',1)
h=h.replace(', maximum-scale=1.0, user-scalable=no','')
h=h.replace('rutas óptimas, costos precisos y transportistas recomendados','rutas, estimaciones y transportistas')
assert '/__health' not in h
(p/'index.html').write_text(h)
