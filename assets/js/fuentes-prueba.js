(function(){try{var q=new URLSearchParams(location.search);
["fuente","fondo","cab"].forEach(function(k){var v=q.get(k);if(v)localStorage.setItem(k,v)});
var f=localStorage.getItem("fuente")||"e",g=localStorage.getItem("fondo")||"c",h=localStorage.getItem("cab")||"c";
if(f!=="a")document.documentElement.setAttribute("data-fuente",f);
if(g!=="a")document.documentElement.setAttribute("data-fondo",g);
if(h!=="a")document.documentElement.setAttribute("data-cab",h);
if(q.get("fuente")===null&&q.get("fondo")===null&&q.get("cab")===null&&!localStorage.getItem("fuente-selector"))return;localStorage.setItem("fuente-selector","1");
window.addEventListener("DOMContentLoaded",function(){var d=document.createElement("div");d.className="selector-fuente";
function fila(titulo,clave,actual,ops){var s=document.createElement("span");s.textContent=titulo;d.appendChild(s);ops.forEach(function(o){var b=document.createElement("button");b.textContent=o[1];b.setAttribute("aria-pressed",String(actual===o[0]));b.onclick=function(){localStorage.setItem(clave,o[0]);location.reload()};d.appendChild(b)})}
fila("Fuente:","fuente",f,[["a","A"],["b","B"],["c","C"],["d","D"],["e","E mixta"]]);
var sp=document.createElement("i");sp.className="sep";d.appendChild(sp);
fila("Fondo:","fondo",g,[["a","Crema (antes)"],["b","Blanco roto"],["c","Gris azulado"],["d","Blanco"]]);
var sp2=document.createElement("i");sp2.className="sep";d.appendChild(sp2);
fila("Líneas:","cab",h,[["a","Actual"],["b","Limpia"],["c","Franja azul"],["d","Menú en banda"]]);
document.body.appendChild(d)})}catch(e){}})();
