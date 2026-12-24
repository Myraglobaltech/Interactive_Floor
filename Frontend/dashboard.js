'use strict';
const gamesTab=document.getElementById('gamesTab');
const adminTab=document.getElementById('adminTab');
const gamesPanel=document.getElementById('gamesPanel');
const adminPanel=document.getElementById('adminPanel');
const gameFrame=document.getElementById('gameFrame');
const adminFrame=document.getElementById('adminFrame');
const adminDialog=document.getElementById('adminDialog');
const adminForm=document.getElementById('adminForm');
const adminCode=document.getElementById('adminCode');
const adminError=document.getElementById('adminError');
const startupSetting=document.getElementById('startupSetting');
const startupToggle=document.getElementById('startupToggle');
const updateStatusElement=document.getElementById('updateStatus');
const checkUpdatesButton=document.getElementById('checkUpdates');
const appVersionLabel=document.getElementById('appVersion');
const ADMIN_CODE_SHA256='94fe12043cda31f88844a3689382ac01ef9f1a0345ce3a4bd80642827c786861';
let adminLoaded=false;
let adminFrameReady=false;
let pendingGamePort='';
let latestFloorTouchState=null;
let latestFloorTouchSequence=-1;
let floorTouchDiagnostics={adminMessages:0,forwardedMessages:0,lastAdminAt:null,lastSequence:null};
window.__mosenFloorTouchDiagnostics=floorTouchDiagnostics;
window.__mosenFloorTouchState=null;
function forwardFloorTouchState(){if(!latestFloorTouchState)return;floorTouchDiagnostics.forwardedMessages++;gameFrame.contentWindow?.postMessage({...latestFloorTouchState,diagnostics:{adminMessages:floorTouchDiagnostics.adminMessages,forwardedMessages:floorTouchDiagnostics.forwardedMessages}},location.origin)}
function receiveFloorTouchState(data){
  if(data?.type!=='floor-touch-contacts')return;
  const sequence=Number.isFinite(data.sequence)?data.sequence:latestFloorTouchSequence+1;
  if(sequence<=latestFloorTouchSequence)return;
  latestFloorTouchSequence=sequence;
  latestFloorTouchState={...data,sequence};
  floorTouchDiagnostics.adminMessages++;
  floorTouchDiagnostics.lastAdminAt=new Date().toISOString();
  floorTouchDiagnostics.lastSequence=sequence;
  window.__mosenFloorTouchState=latestFloorTouchState;
  forwardFloorTouchState();
}
const floorTouchChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('mosen-floor-touch'):null;
if(floorTouchChannel)floorTouchChannel.onmessage=event=>receiveFloorTouchState(event.data);
function setTab(tab){
  const admin=tab==='admin';
  gamesTab.setAttribute('aria-selected',String(!admin));
  adminTab.setAttribute('aria-selected',String(admin));
  gamesPanel.hidden=admin;
  adminPanel.hidden=!admin;
  startupSetting.hidden=!admin||!window.mosenDesktop;
  checkUpdatesButton.hidden=!admin||!window.mosenDesktop;
  if(admin&&window.mosenDesktop){
    window.mosenDesktop.getAutoLaunch().then(enabled=>{startupToggle.checked=Boolean(enabled)}).catch(error=>console.error('Could not read Windows sign-in setting:',error));
  }
  if(admin&&adminLoaded)adminFrame.contentWindow?.postMessage({type:'floor-touch-request-state'},location.origin);
}
async function unlock(code){
  if(!globalThis.crypto?.subtle)return false;
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
  const hex=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  return hex===ADMIN_CODE_SHA256;
}
gamesTab.addEventListener('click',()=>setTab('games'));
adminTab.addEventListener('click',()=>{adminError.textContent='';adminCode.value='';adminDialog.showModal();adminCode.focus()});
document.getElementById('cancelAdmin').addEventListener('click',()=>adminDialog.close());
startupToggle.addEventListener('change',async()=>{
  startupToggle.disabled=true;
  try{startupToggle.checked=await window.mosenDesktop.setAutoLaunch(startupToggle.checked)}
  catch(error){startupToggle.checked=!startupToggle.checked;console.error('Could not update Windows sign-in setting:',error)}
  finally{startupToggle.disabled=false}
});
function showUpdateStatus(status){
  updateStatusElement.dataset.state=status?.state||'scheduled';
  updateStatusElement.textContent=status?.message||'Update check scheduled';
  updateStatusElement.title=updateStatusElement.textContent;
}
if(window.mosenDesktop){
  window.mosenDesktop.getAppVersion().then(version=>{appVersionLabel.textContent=`v${version}`}).catch(error=>{appVersionLabel.textContent='';console.error('Could not read app version:',error)});
  window.mosenDesktop.getUpdateStatus().then(showUpdateStatus).catch(error=>showUpdateStatus({state:'error',message:`Update status unavailable: ${error.message}`}));
  window.mosenDesktop.onUpdateStatus(showUpdateStatus);
}
checkUpdatesButton.addEventListener('click',async()=>{
  checkUpdatesButton.disabled=true;
  showUpdateStatus({state:'checking',message:'Checking for updates…'});
  try{showUpdateStatus(await window.mosenDesktop.checkForUpdates())}
  catch(error){showUpdateStatus({state:'error',message:`Update check failed: ${error.message}`})}
  finally{checkUpdatesButton.disabled=false}
});
adminForm.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!(await unlock(adminCode.value))){adminError.textContent='Incorrect code. Access was not granted.';adminCode.select();return}
  if(!adminLoaded){adminFrame.src='admin-calibration.html?admin=1';adminLoaded=true}
  adminDialog.close();setTab('admin');
});
adminFrame.addEventListener('load',()=>{
  adminFrameReady=true;
  if(pendingGamePort){adminFrame.contentWindow.postMessage({type:'mosen-admin-connect',portName:pendingGamePort},location.origin);pendingGamePort=''}
  adminFrame.contentWindow?.postMessage({type:'floor-touch-request-state'},location.origin);
});
gameFrame.addEventListener('load',()=>{
  forwardFloorTouchState();
  adminFrame.contentWindow?.postMessage({type:'floor-touch-request-state'},location.origin);
});
async function sendSerialPortsToGame(){
  try{
    const response=await fetch('/api/serial/ports',{cache:'no-store'});
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    const result=await response.json();
    gameFrame.contentWindow?.postMessage({type:'mosen-serial-ports',ports:Array.isArray(result.ports)?result.ports:[]},location.origin);
  }catch(error){gameFrame.contentWindow?.postMessage({type:'mosen-serial-ports',ports:[],error:error.message},location.origin)}
}
window.addEventListener('message',event=>{
  if(event.origin!==location.origin)return;
  if(event.source===gameFrame.contentWindow){
    if(event.data?.type==='mosen-game-mode'){
      document.querySelector('.shell')?.classList.toggle('game-active',Boolean(event.data.active));
    }else if(event.data?.type==='floor-touch-request-state'){
      forwardFloorTouchState();
      adminFrame.contentWindow?.postMessage({type:'floor-touch-request-state'},location.origin);
    }else if(event.data?.type==='mosen-request-serial-ports')sendSerialPortsToGame();
    else if(event.data?.type==='mosen-connect-serial-port'&&typeof event.data.portName==='string'){
      pendingGamePort=event.data.portName;
      if(!adminLoaded){adminLoaded=true;adminFrame.src='admin-calibration.html?admin=1&autoconnect=1&bridge=1'}
      else if(adminFrameReady){adminFrame.contentWindow.postMessage({type:'mosen-admin-connect',portName:pendingGamePort},location.origin);pendingGamePort=''}
    }
    return;
  }
  if(event.source!==adminFrame.contentWindow)return;
  if(event.data?.type==='mosen-set-serial-port'){
    const requestId=event.data.requestId;
    if(!window.mosenDesktop){adminFrame.contentWindow?.postMessage({type:'mosen-serial-port-result',requestId,ok:false},location.origin);return}
    window.mosenDesktop.setSerialPort(event.data.portName).then(portName=>{
      adminFrame.contentWindow?.postMessage({type:'mosen-serial-port-result',requestId,ok:Boolean(portName)},location.origin);
    }).catch(()=>adminFrame.contentWindow?.postMessage({type:'mosen-serial-port-result',requestId,ok:false},location.origin));
    return;
  }
  if(event.data?.type==='floor-touch-contacts')receiveFloorTouchState(event.data);
});

// Keep the Admin LiDAR service alive behind the library so it can restore the
// last COM port and calibration profile at launch. The Admin tab still requires
// its password before it is shown.
adminLoaded=true;
adminFrame.src='admin-calibration.html?admin=1&autoconnect=1&bridge=1';
