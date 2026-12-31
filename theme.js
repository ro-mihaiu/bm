(()=>{
 const nav=document.querySelector('.site-header nav');
 if(!nav)return;
 const toggle=document.createElement('button');
 toggle.className='theme-switch';
 function update(light){
  document.documentElement.classList.toggle('light',light);
  toggle.textContent=light?'Dark mode':'Light mode'
 }
 let light=false;
 try{light=localStorage.getItem('theme')==='light'}catch{}
 update(light);
 toggle.onclick=()=>{
  update(light=!light);
  try{localStorage.setItem('theme',light?'light':'dark')}catch{}
 };
 nav.append(toggle)
})();