"use strict";

const tables=[
  {id:"01",capacity:2,tone:"free",label:"Disponível"},
  {id:"02",capacity:4,tone:"occupied",label:"Ocupada"},
  {id:"03",capacity:4,tone:"free",label:"Disponível"},
  {id:"04",capacity:6,tone:"maintenance",label:"Em manutenção"}
];
const dateFormatter=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo"});
const today=()=>dateFormatter.format(new Date());
const dateLabel=value=>value.split("-").reverse().join("/");
const validDate=value=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<today())return false;
  const parsed=new Date(value+"T00:00:00Z");
  return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value;
};
const initial=()=>({view:"client",selected:null,date:today(),party:2,time:"19:00",booking:null});
let state=initial();
const content=document.querySelector("#demo-content");
const status=document.querySelector("#status");
const announce=message=>status.textContent=message;
const safe=text=>String(text).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const chairs=count=>'<span class="chair"></span>'.repeat(count);

function transition(current,action,value){
  if(action==="reset")return initial();
  if(action==="view")return {...current,view:value};
  if(action==="date"||action==="time"||action==="party")return {...current,[action]:value,selected:null};
  if(action==="select"){
    if(!validDate(current.date)||!tables.some(table=>table.id===value&&table.tone==="free"&&table.capacity>=current.party)||current.booking)return current;
    return {...current,selected:value};
  }
  if(action==="book"&&validDate(current.date)&&current.selected&&!current.booking&&value.trim()){
    return {...current,booking:{name:value.trim().slice(0,60),table:current.selected,party:current.party,date:current.date,time:current.time,status:"reserved"}};
  }
  if(action==="arrival"&&current.booking?.status==="reserved"){
    return {...current,booking:{...current.booking,status:"occupied"}};
  }
  if(action==="finish"&&current.booking?.status==="occupied"){
    return {...current,booking:{...current.booking,status:"finished"}};
  }
  return current;
}

function mapMarkup(){
  return `<section class="room" aria-labelledby="room-title"><h3 id="room-title">Salão principal</h3><div class="grid">${tables.map(table=>{
    const booking=state.booking?.table===table.id?state.booking:null;
    const tone=booking&&booking.status!=="finished"?booking.status:table.tone;
    const label=booking&&booking.status!=="finished"?(tone==="occupied"?"Ocupada por "+safe(booking.name):"Reservada"):
      (state.view==="client"&&tone==="free"&&table.capacity<state.party?"Capacidade insuficiente":table.label);
    const disabled=state.view!=="client"||state.booking||!validDate(state.date)||tone!=="free"||table.capacity<state.party;
    return `<button type="button" class="cell" data-table="${table.id}" data-tone="${tone}" aria-label="Mesa ${table.id}, ${table.capacity} lugares, ${label}" aria-pressed="${state.selected===table.id&&!state.booking}" ${disabled?"disabled":""}>
      <span class="chair-row" aria-hidden="true">${chairs(Math.ceil(table.capacity/2))}</span>
      <span class="table-top ${table.capacity===2?"round":""}"><strong>Mesa ${table.id}</strong><small>${table.capacity} lugares</small></span>
      <span class="chair-row" aria-hidden="true">${chairs(Math.floor(table.capacity/2))}</span><span class="cell-status">${label}</span></button>`;
  }).join("")}</div></section>`;
}
function client(){
  if(state.booking){
    return `<div class="booking"><h3>${state.booking.status==="finished"?"Atendimento concluído":"Reserva confirmada"}</h3><p>${safe(state.booking.name)} · Mesa ${state.booking.table} · ${dateLabel(state.booking.date)} às ${state.booking.time} · ${state.booking.party} pessoa(s).</p><button class="primary" data-show-team>Ver no painel da equipe</button></div>${mapMarkup()}`;
  }
  const options=(items,value)=>items.map(item=>`<option value="${item}" ${item===value?"selected":""}>${item}</option>`).join("");
  return `<div class="demo-fields"><label>Data<input type="date" id="date" min="${today()}" value="${safe(state.date)}" required ${validDate(state.date)?"":'aria-invalid="true" aria-describedby="status"'}></label>
  <label>Horário<select id="time">${options(["18:00","19:00","20:00","21:00"],state.time)}</select></label>
  <label>Pessoas<select id="party">${options([1,2,3,4,5,6],state.party)}</select></label></div>
  ${mapMarkup()}${state.selected?`<form id="name-form" class="name-form"><label>Nome fictício<input name="name" required maxlength="60" autocomplete="off" value="Marina Costa"></label><button class="primary">Reservar mesa ${state.selected}</button></form>`:""}`;
}
function team(){
  const booking=state.booking;
  if(!booking)return `<div class="team-card"><p>Faça uma reserva na visão <strong>Cliente</strong> para acompanhá-la aqui.</p></div>${mapMarkup()}`;
  const label={reserved:"Confirmada",occupied:"Em atendimento",finished:"Concluída"}[booking.status];
  const action=booking.status==="reserved"?'<button class="primary" data-operation="arrival">Registrar chegada</button>':
    booking.status==="occupied"?'<button class="primary" data-operation="finish">Encerrar e liberar mesa</button>':"";
  return `<div class="team-card"><div><h3>${safe(booking.name)}</h3><p>${dateLabel(booking.date)} às ${booking.time} · Mesa ${booking.table} · ${booking.party} pessoa(s) · ${label}</p></div>${action}</div>${mapMarkup()}`;
}
function render(){
  document.querySelectorAll("[data-view]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.view===state.view)));
  content.innerHTML=state.view==="client"?client():team();
}
function dispatch(action,value,message){
  const next=transition(state,action,value);
  if(next===state)return;
  state=next;
  render();
  announce(message??"");
}
document.querySelector(".switch").addEventListener("click",event=>{
  const view=event.target.closest("[data-view]")?.dataset.view;
  if(view)dispatch("view",view);
});
document.querySelector("#reset").addEventListener("click",()=>dispatch("reset",null,"Demonstração reiniciada."));
content.addEventListener("focusin",event=>{
  if(event.target.id==="date")event.target.min=today();
});
content.addEventListener("change",event=>{
  const {id,value}=event.target;
  if(id==="date"){
    dispatch("date",value,validDate(value)?"":"Escolha a data de hoje ou uma data futura.");
    document.getElementById(id)?.focus();
  }
  if(id==="time"||id==="party"){
    dispatch(id,id==="party"?Number(value):value);
    document.getElementById(id)?.focus();
  }
});
content.addEventListener("click",event=>{
  const button=event.target.closest("button");
  if(!button)return;
  if(button.dataset.table){
    dispatch("select",button.dataset.table,`Mesa ${button.dataset.table} selecionada.`);
    document.querySelector("#name-form input")?.focus();
  }
  if(button.hasAttribute("data-show-team")){
    dispatch("view","team");
    document.querySelector('[data-view="team"]').focus();
  }
  if(button.dataset.operation){
    const operation=button.dataset.operation;
    dispatch(operation,null,operation==="arrival"?"Chegada registrada. A mesa agora está ocupada.":"Atendimento encerrado. A mesa está disponível.");
    document.querySelector("[data-operation]")?.focus();
  }
});
content.addEventListener("submit",event=>{
  if(event.target.id!=="name-form")return;
  event.preventDefault();
  if(!validDate(state.date)){
    dispatch("date",state.date,"Escolha a data de hoje ou uma data futura.");
    document.getElementById("date")?.focus();
    return;
  }
  dispatch("book",new FormData(event.target).get("name"),"Reserva confirmada. Você pode acompanhar a chegada na visão Equipe.");
  document.querySelector("[data-show-team]")?.focus();
});
render();
