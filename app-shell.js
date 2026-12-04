(()=>{const modules=[
{key:"home",label:"Overview",icon:"⌂",href:"/index.html"},
{key:"daily",label:"Daily Inspection",icon:"▦",href:"/daily-dashboard/index.html"},
{key:"assessment",label:"Initial Business Assessment Form",icon:"◫",href:"/initial-business-assessment/index.html"},
{key:"headops",label:"Head Inspector",icon:"▤",href:"/head-inspector/index.html"},
{key:"field",label:"Business Map",icon:"⌖",href:"/field-inspection/index.html"},
{key:"add",label:"Business Mapping",icon:"+",href:"/field-inspection/inspection.html"},
{key:"gas",label:"Gas Price Inspection",icon:"⛽",href:"/gas-price-inspection/index.html"},
{key:"management",label:"Management",icon:"▥",href:"/boss-dashboard/index.html"},
{key:"zonal",label:"Zonal Values",icon:"⌖",href:"/zonal-values/index.html"},
{key:"tax",label:"Tax Code",icon:"₱",href:"/tax-code/index.html"},
{key:"procedures",label:"Procedures",icon:"✓",href:"/procedures/index.html"},
{key:"faq",label:"FAQs",icon:"?",href:"/faqs/index.html"},
{key:"ai",label:"AI Assistant",icon:"✦",href:"/ai-assistant/index.html"}];
const pagePath=new URL(location.href).pathname.replace(/\\/g,"/").toLowerCase();
const fileName=pagePath.split("/").filter(Boolean).pop()||"index.html";
let key=pagePath.includes("/initial-business-assessment/")?"assessment":pagePath.includes("/head-inspector/")?"headops":pagePath.includes("/zonal-values/")?"zonal":pagePath.includes("/tax-code/")?"tax":pagePath.includes("/procedures/")?"procedures":pagePath.includes("/faqs/")?"faq":pagePath.includes("/ai-assistant/")?"ai":fileName==="inspection.html"?"add":pagePath.includes("/daily-dashboard/")?"daily":pagePath.includes("/field-inspection/")?"field":pagePath.includes("/gas-price-inspection/")?"gas":pagePath.includes("/boss-dashboard/")?"management":"home";
function nav(){return modules.filter(m=>m.key!=="ai").map(m=>'<a class="'+(m.key===key?"active":"")+'" href="'+m.href+'"><span class="ico">'+m.icon+'</span><span>'+m.label+'</span></a>').join("")}
function boot(){document.body.classList.add("bptfo-unified");
const shell=document.createElement("aside");shell.className="bptfo-shell";shell.innerHTML='<div class="bptfo-brand"><img src="/logo.webp" alt="BPLO"><div><strong>BPLO</strong><small>Tanauan City · Inspection</small></div></div><nav class="bptfo-nav" aria-label="BPLO modules">'+nav()+'</nav><div class="bptfo-sidefoot"><b>BUSINESS PERMITS & TRICYCLE FRANCHISING OFFICE</b><br>Unified inspection frontend</div>';
const top=document.createElement("header");top.className="bptfo-top";top.innerHTML='<button class="bptfo-menu-btn" type="button" aria-expanded="false" aria-controls="bptfo-menu"><span class="menu-icon">☰</span><span>BPLO Menu</span></button><div class="crumb"><span>BPLO</span> / '+modules.find(m=>m.key===key).label.toUpperCase()+'</div><span class="bptfo-status">● Connected</span>';
const mob=document.createElement("nav");mob.className="bptfo-mobile-nav";mob.innerHTML=nav().replaceAll('class="','class="').replaceAll('><span class="ico">','><span class="mi">');
document.body.prepend(shell);document.body.prepend(top);
const menu=document.createElement("div");
menu.id="bptfo-menu";menu.className="bptfo-menu";menu.setAttribute("aria-hidden","true");
menu.innerHTML='<div class="bptfo-menu-panel" role="dialog" aria-label="BPLO Menu"><div class="bptfo-menu-head"><img src="/logo.webp" alt="BPLO"><div><strong>BPLO PORTAL</strong><small>Tanauan City · Inspection</small></div></div><nav aria-label="BPLO modules">'+nav()+'</nav></div>';
document.body.append(menu);
const menuBtn=top.querySelector(".bptfo-menu-btn");
const closeMenu=()=>{menu.classList.remove("open");menu.setAttribute("aria-hidden","true");menuBtn.setAttribute("aria-expanded","false");document.body.classList.remove("bptfo-menu-open")};
const openMenu=()=>{menu.classList.add("open");menu.setAttribute("aria-hidden","false");menuBtn.setAttribute("aria-expanded","true");document.body.classList.add("bptfo-menu-open")};
menuBtn.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();menu.classList.contains("open")?closeMenu():openMenu()});
menu.addEventListener("click",e=>{if(e.target===menu)closeMenu();else if(e.target.closest("a"))closeMenu()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeMenu()});
const credit=document.createElement("div");credit.className="bptfo-powered-by";credit.setAttribute("aria-label","Powered by Jhaim’s Cafe");credit.innerHTML='<span class="cup" aria-hidden="true">☕</span><span>Powered by <strong>Jhaim’s Cafe</strong></span>';document.body.append(credit);
/* Public AI assistant is loaded only on its dedicated page. */
if(key==="daily"){const old=document.querySelector("body>.app-shell");if(old){old.querySelector(".sidebar")?.remove();old.querySelector(".topbar")?.remove();old.style.marginLeft="0"}}
if(key==="management"){document.querySelector("body>.sidebar")?.remove();document.querySelector("body>.main")?.classList.add("bptfo-content-pad")}
if(key==="field"||key==="gas"||key==="add"){document.querySelector(".hero")?.classList.add("legacy-hero-hide")}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot()})();