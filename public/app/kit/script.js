log=console.log.bind(window.console);
var kitVersi = '2026-12-05a'; // naikkan tiap kit diunggah; muncul di Console agar mudah memastikan versi kit yang termuat
log('donat', kitVersi);

url=function(id){
    var slug = window.location.search.replace("?", "").toLowerCase();
    if(!slug) slug = "beranda/beranda/1"; // Default route
    let [app, func, param] = slug.split("/");
    if (window.auth && auth.required && !auth.session() && app !== 'auth') { app = 'auth'; func = 'login'; param = '1'; }
    document.body.classList.toggle('auth-mode', app === 'auth');
    if (window.auth) auth.renderBox();
    
    try { if(window[app] && window[app].controller[func]) {
        window[app].controller[func](param)
        ActiveMenu(app)
    } else {
        d.gebi('content').innerHTML = "404 Not Found";
    }
    } catch (e) {
        console.error("Routing Error:", e);
    }
    
};

navigate=function(path) {
    window.history.pushState({}, "", "?" + path);
    url();
}

async function ActiveMenu(targetMenu) {
    const currentActive = document.querySelector('#leftmenu li.active');
    if (currentActive) currentActive.classList.remove('active');
    const target = document.querySelector(`#leftmenu li[data-info="${targetMenu}"]`);
    if (target) target.classList.add('active');
}



window.onpopstate = () => url();
document.addEventListener('DOMContentLoaded', () => {
    // identitas aplikasi dari app.data.js (appInfo): judul tab, nama di sidebar, teks kaki sidebar
    if (window.appInfo) {
        document.title = appInfo.nama;
        var h = document.querySelector('#menu .sidebar-header p'), f = document.querySelector('#menu .sidebar-footer');
        if (h) { h.textContent = appInfo.nama; }
        if (f) { f.textContent = appInfo.organisasi + (appInfo.api ? '' : ' \u00b7 mode dataset'); }
    }
    url();
});
