import{g as pe,E as fe,m as me,s as ve,b as c,d as V,n as x,_ as p,j as a,V as l,o as he,H as ge,f as be,p as P,q as b,u as G,S as xe,v as ye,w as we,e as Ce,x as Ee,X as Ne,y as je,z as Fe,A as Se,i as E,k as g,B as ke,D as q,F as J,r as _,G as Be,J as _e,K as Te,M as Ae,N as He,O as Pe,P as K,Q as T}from"./vendors.80d77c85.js";import{c as h,P as De,t as $,T as Re}from"./common.e182e1f0.js";(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const o of document.querySelectorAll('link[rel="modulepreload"]'))n(o);new MutationObserver(o=>{for(const i of o)if(i.type==="childList")for(const s of i.addedNodes)s.tagName==="LINK"&&s.rel==="modulepreload"&&n(s)}).observe(document,{childList:!0,subtree:!0});function r(o){const i={};return o.integrity&&(i.integrity=o.integrity),o.referrerPolicy&&(i.referrerPolicy=o.referrerPolicy),o.crossOrigin==="use-credentials"?i.credentials="include":o.crossOrigin==="anonymous"?i.credentials="omit":i.credentials="same-origin",i}function n(o){if(o.ep)return;o.ep=!0;const i=r(o);fetch(o.href,i)}})();var ze=`
/* H5 端隐藏 TabBar 空图标（只隐藏没有 src 的图标） */
.weui-tabbar__icon:not([src]),
.weui-tabbar__icon[src=''] {
  display: none !important;
}

.weui-tabbar__item:has(.weui-tabbar__icon:not([src])) .weui-tabbar__label,
.weui-tabbar__item:has(.weui-tabbar__icon[src='']) .weui-tabbar__label {
  margin-top: 0 !important;
}

/* Vite 错误覆盖层无法选择文本的问题 */
vite-error-overlay {
  /* stylelint-disable-next-line property-no-vendor-prefix */
  -webkit-user-select: text !important;
}

vite-error-overlay::part(window) {
  max-width: 90vw;
  padding: 10px;
}

.taro_page {
  overflow: auto;
}

::-webkit-scrollbar {
  width: 4px;
  height: 4px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 2px;
}

::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 0, 0, 0.3);
}

/* H5 导航栏页面自动添加顶部间距 */
body.h5-navbar-visible .taro_page {
  padding-top: 44px;
}

body.h5-navbar-visible .toaster[data-position^="top"] {
  top: 44px !important;
}

/* Sheet 组件在 H5 导航栏下的位置修正 */
body.h5-navbar-visible .sheet-content:not([data-side="bottom"]) {
    top: 44px !important;
}

/*
 * H5 端 rem 适配：与小程序 rpx 缩放一致
 * 375px 屏幕：1rem = 16px，小程序 32rpx = 16px
 */
html {
    font-size: 4vw !important;
}

/* H5 端组件默认样式修复 */
taro-view-core {
    display: block;
}

taro-text-core {
    display: inline;
}

taro-input-core {
    display: block;
    width: 100%;
}

taro-input-core input {
    width: 100%;
    background: transparent;
    border: none;
    outline: none;
}

taro-input-core.taro-otp-hidden-input input {
    color: transparent;
    caret-color: transparent;
    -webkit-text-fill-color: transparent;
}

/* 全局按钮样式重置 */
taro-button-core,
button {
    margin: 0 !important;
    padding: 0 !important;
    line-height: inherit;
    display: flex;
    align-items: center;
    justify-content: center;
}

taro-button-core::after,
button::after {
    border: none;
}

taro-textarea-core > textarea,
.taro-textarea,
textarea.taro-textarea {
    resize: none !important;
}
`,Oe=`
/* PC 宽屏适配 - 基础布局 */
@media (min-width: 769px) {
  html {
    font-size: 15px !important;
  }

  body {
    background-color: #f3f4f6 !important;
    display: flex !important;
    justify-content: center !important;
    align-items: center !important;
    min-height: 100vh !important;
  }
}
`,Le=`
/* PC 宽屏适配 - 手机框样式（有 TabBar 页面） */
@media (min-width: 769px) {
  .taro-tabbar__container {
    width: 375px !important;
    max-width: 375px !important;
    height: calc(100vh - 40px) !important;
    max-height: 900px !important;
    background-color: #fff !important;
    transform: translateX(0) !important;
    box-shadow: 0 0 20px rgba(0, 0, 0, 0.1) !important;
    border-radius: 20px !important;
    overflow: hidden !important;
    position: relative !important;
  }

  .taro-tabbar__panel {
    height: 100% !important;
    overflow: auto !important;
  }
}

/* PC 宽屏适配 - Toast 定位到手机框范围内 */
@media (min-width: 769px) {
  body .toaster {
    left: 50% !important;
    right: auto !important;
    width: 375px !important;
    max-width: 375px !important;
    transform: translateX(-50%) !important;
    box-sizing: border-box !important;
  }
}

/* PC 宽屏适配 - 手机框样式（无 TabBar 页面，通过 JS 添加 no-tabbar 类） */
@media (min-width: 769px) {
  body.no-tabbar #app {
    width: 375px !important;
    max-width: 375px !important;
    height: calc(100vh - 40px) !important;
    max-height: 900px !important;
    background-color: #fff !important;
    box-shadow: 0 0 20px rgba(0, 0, 0, 0.1) !important;
    border-radius: 20px !important;
    overflow: hidden !important;
    position: relative !important;
    transform: translateX(0) !important;
  }

  body.no-tabbar #app .taro_router {
    height: 100% !important;
    overflow: auto !important;
  }
}
`;function Ie(){var t=document.createElement("style");t.innerHTML=ze+Oe+Le,document.head.appendChild(t)}function Ve(){var t=function(){var n=!!document.querySelector(".taro-tabbar__container");document.body.classList.toggle("no-tabbar",!n)};t();var e=new MutationObserver(t);e.observe(document.body,{childList:!0,subtree:!0})}function $e(){Ie(),Ve()}function Me(){var t=pe();if(t===fe.WEAPP)try{var e=me(),r=e.miniProgram.envVersion;console.log("[Debug] envVersion:",r),r!=="release"&&ve({enableDebug:!0})}catch(n){console.error("[Debug] 开启调试模式失败:",n)}}var Ue={visible:!1,title:"",bgColor:"#ffffff",textStyle:"black",navStyle:"default",transparent:"none",leftIcon:"none"},We=function(){var e,r=P();return(r==null||(e=r.config)===null||e===void 0?void 0:e.window)||{}},Xe=function(){var e,r,n=(e=P())===null||e===void 0||(e=e.config)===null||e===void 0?void 0:e.tabBar;return new Set((n==null||(r=n.list)===null||r===void 0?void 0:r.map(function(o){return o.pagePath}))||[])},M=function(){var e,r=P();return(r==null||(e=r.config)===null||e===void 0||(e=e.pages)===null||e===void 0?void 0:e[0])||"pages/index/index"},F=function(e){return e.replace(/^\//,"")},Ye=function(e,r,n,o){if(!e)return"none";var i=F(e),s=F(o),f=i===s,u=r.has(i)||r.has("/".concat(i)),m=n>1;return u||f?"none":m?"back":"home"},Ge=function(){var e=c.useState(Ue),r=V(e,2),n=r[0],o=r[1],i=c.useState(0),s=V(i,2),f=s[0],u=s[1],m=c.useCallback(function(){var d=x.getCurrentPages();if(d.length===0){o(function(de){return p(p({},de),{},{visible:!1})});return}var v=d[d.length-1],O=(v==null?void 0:v.route)||"";if(O){var y=(v==null?void 0:v.config)||{},w=We(),N=Xe(),le=M(),j=F(O),L=F(le),ue=j===L,ce=N.has(j)||N.has("/".concat(j)),I=N.size<=1&&d.length<=1&&(ue||ce);o({visible:!I,title:document.title||y.navigationBarTitleText||w.navigationBarTitleText||"",bgColor:y.navigationBarBackgroundColor||w.navigationBarBackgroundColor||"#ffffff",textStyle:y.navigationBarTextStyle||w.navigationBarTextStyle||"black",navStyle:y.navigationStyle||w.navigationStyle||"default",transparent:y.transparentTitle||w.transparentTitle||"none",leftIcon:I?"none":Ye(j,N,d.length,L)})}},[]);x.useDidShow(function(){m()}),x.usePageScroll(function(d){var v=d.scrollTop;n.transparent==="auto"&&u(Math.min(v/100,1))}),c.useEffect(function(){var d=null,v=new MutationObserver(function(){d&&clearTimeout(d),d=setTimeout(function(){m()},50)});return v.observe(document.head,{subtree:!0,childList:!0,characterData:!0}),m(),function(){v.disconnect(),d&&clearTimeout(d)}},[m]);var B=n.visible&&n.navStyle!=="custom";if(c.useEffect(function(){B?document.body.classList.add("h5-navbar-visible"):document.body.classList.remove("h5-navbar-visible")},[B]),!B)return a.jsx(a.Fragment,{});var z=n.textStyle==="white"?"#fff":"#333",ae=n.textStyle==="white"?"text-white":"text-gray-800",oe=function(){return n.transparent==="always"?{backgroundColor:"transparent"}:n.transparent==="auto"?{backgroundColor:n.bgColor,opacity:f}:{backgroundColor:n.bgColor}},ie=function(){return x.navigateBack()},se=function(){var v=M();x.reLaunch({url:"/".concat(v)})};return a.jsxs(a.Fragment,{children:[a.jsxs(l,{className:"fixed top-0 left-0 right-0 h-11 flex items-center justify-center z-1000",style:oe(),children:[n.leftIcon==="back"&&a.jsx(l,{className:"absolute left-2 top-1/2 -translate-y-1/2 p-1 flex items-center justify-center",onClick:ie,children:a.jsx(he,{size:24,color:z})}),n.leftIcon==="home"&&a.jsx(l,{className:"absolute left-2 top-1/2 -translate-y-1/2 p-1 flex items-center justify-center",onClick:se,children:a.jsx(ge,{size:22,color:z})}),a.jsx(be,{className:"text-base font-medium max-w-3/5 truncate ".concat(ae),children:n.title})]}),a.jsx(l,{className:"h-11 shrink-0"})]})},qe=function(e){var r=e.children;return a.jsxs(a.Fragment,{children:[a.jsx(Ge,{}),r]})},Je=["className","variant"],Ke=G("inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",{variants:{variant:{default:"border-transparent bg-primary text-primary-foreground hover:bg-primary hover:bg-opacity-80",secondary:"border-transparent bg-secondary text-secondary-foreground hover:bg-secondary hover:bg-opacity-80",destructive:"border-transparent bg-destructive text-destructive-foreground hover:bg-destructive hover:bg-opacity-80",outline:"text-foreground"}},defaultVariants:{variant:"default"}});function A(t){var e=t.className,r=t.variant,n=b(t,Je);return a.jsx(l,p({className:h(Ke({variant:r}),e)},n))}var Qe=["className","variant","size","asChild","disabled"],Ze=G("inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",{variants:{variant:{default:"bg-primary text-primary-foreground hover:bg-primary hover:bg-opacity-90",destructive:"bg-destructive text-destructive-foreground hover:bg-destructive hover:bg-opacity-90",outline:"border border-input bg-background hover:bg-accent hover:text-accent-foreground",secondary:"bg-secondary text-secondary-foreground hover:bg-secondary hover:bg-opacity-80",ghost:"hover:bg-accent hover:text-accent-foreground",link:"text-primary underline-offset-4 hover:underline"},size:{default:"h-10 px-4 py-2",sm:"h-9 rounded-md px-3",lg:"h-11 rounded-md px-8",icon:"h-10 w-10"}},defaultVariants:{variant:"default",size:"default"}}),C=c.forwardRef(function(t,e){var r,n=t.className,o=t.variant,i=t.size;t.asChild;var s=t.disabled,f=b(t,Qe),u=(r=f.tabIndex)!==null&&r!==void 0?r:s?-1:0;return a.jsx(l,p(p({className:h(Ze({variant:o,size:i,className:n}),s&&"opacity-50 pointer-events-none"),ref:e},{tabIndex:u}),{},{hoverClass:s?void 0:"border-ring ring-2 ring-ring ring-offset-2 ring-offset-background"},f))});C.displayName="Button";var er=["className","children"],rr=["className"],nr=["className"],tr=["className"],ar=["className"],or=["className"],D=c.createContext({hasHeader:!1}),Q=c.forwardRef(function(t,e){var r=t.className,n=t.children,o=b(t,er),i=c.Children.toArray(n).some(function(s){return c.isValidElement(s)&&s.type.displayName==="CardHeader"});return a.jsx(D.Provider,{value:{hasHeader:i},children:a.jsx(l,p(p({ref:e,className:h("rounded-lg border bg-card text-card-foreground shadow-sm",r)},o),{},{children:n}))})});Q.displayName="Card";var Z=c.forwardRef(function(t,e){var r=t.className,n=b(t,rr);return a.jsx(l,p({ref:e,className:h("flex flex-col space-y-2 p-6",r)},n))});Z.displayName="CardHeader";var ee=c.forwardRef(function(t,e){var r=t.className,n=b(t,nr);return a.jsx(l,p({ref:e,className:h("text-2xl font-semibold leading-none tracking-tight",r)},n))});ee.displayName="CardTitle";var ir=c.forwardRef(function(t,e){var r=t.className,n=b(t,tr);return a.jsx(l,p({ref:e,className:h("text-sm text-muted-foreground",r)},n))});ir.displayName="CardDescription";var re=c.forwardRef(function(t,e){var r=t.className,n=b(t,ar),o=c.useContext(D),i=o.hasHeader;return a.jsx(l,p({ref:e,className:h("p-6",i&&"pt-0",r)},n))});re.displayName="CardContent";var sr=c.forwardRef(function(t,e){var r=t.className,n=b(t,or),o=c.useContext(D),i=o.hasHeader;return a.jsx(l,p({ref:e,className:h("flex items-center p-6",i&&"pt-0",r)},n))});sr.displayName="CardFooter";var lr=["className","children","orientation"],ne=c.forwardRef(function(t,e){var r=t.className,n=t.children,o=t.orientation,i=o===void 0?"vertical":o,s=b(t,lr),f=i==="horizontal"||i==="both",u=i==="vertical"||i==="both";return a.jsx(xe,p(p({ref:e,className:h("relative",r),scrollY:u,scrollX:f,style:{overflowX:f?"auto":"hidden",overflowY:u?"auto":"hidden"}},s),{},{children:n}))});ne.displayName="ScrollArea";var ur={error:null,report:"",source:"",visible:!1,open:!1,timestamp:""},U="hsl(360, 100%, 45%)",W=!1,S=ur,H=new Set,cr=function(){H.forEach(function(e){return e()})},dr=function(e){return H.add(e),function(){return H.delete(e)}},X=function(){return S},te=function(e){S=e,cr()},pr=(function(){var t=E(g().m(function e(r){var n,o,i,s,f;return g().w(function(u){for(;;)switch(u.p=u.n){case 0:if(typeof window!="undefined"){u.n=1;break}return u.a(2,!1);case 1:if(u.p=1,!((n=navigator.clipboard)!==null&&n!==void 0&&n.writeText)){u.n=3;break}return u.n=2,navigator.clipboard.writeText(r);case 2:return u.a(2,!0);case 3:u.n=5;break;case 4:u.p=4,s=u.v,console.warn("[H5ErrorBoundary] Clipboard API copy failed:",s);case 5:return u.p=5,o=document.createElement("textarea"),o.value=r,o.setAttribute("readonly","true"),o.style.position="fixed",o.style.opacity="0",document.body.appendChild(o),o.select(),i=document.execCommand("copy"),document.body.removeChild(o),u.a(2,i);case 6:return u.p=6,f=u.v,console.warn("[H5ErrorBoundary] Fallback copy failed:",f),u.a(2,!1)}},e,null,[[5,6],[1,4]])}));return function(r){return t.apply(this,arguments)}})(),fr=function(e){if(e instanceof Error)return e;if(typeof e=="string")return new Error(e);try{return new Error(JSON.stringify(e))}catch(r){return new Error(String(e))}},mr=function(e){var r=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},n=["[H5 Runtime Error]","Time: ".concat(new Date().toISOString()),r.source?"Source: ".concat(r.source):"","Name: ".concat(e.name),"Message: ".concat(e.message),e.stack?`Stack:
`.concat(e.stack):"",r.componentStack?`Component Stack:
`.concat(r.componentStack):"",typeof navigator!="undefined"?"User Agent: ".concat(navigator.userAgent):""].filter(Boolean);return n.join(`

`)},Y=function(e){S.visible&&te(p(p({},S),{},{open:e}))},R=function(e){var r=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};if(typeof window!="undefined"){var n=fr(e),o=mr(n,r),i=new Date().toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit",second:"2-digit"});te({error:n,report:o,source:r.source||"runtime",timestamp:i,visible:!0,open:!1}),console.error("[H5ErrorOverlay] Showing error overlay:",n,r)}},vr=function(e){var r=e.error||new Error(e.message||"Unknown H5 runtime error");R(r,{source:"window.error"})},hr=function(e){R(e.reason,{source:"window.unhandledrejection"})},gr=function(){typeof window=="undefined"||W||(W=!0,window.addEventListener("error",vr),window.addEventListener("unhandledrejection",hr))},br=function(){var e,r,n=c.useSyncExternalStore(dr,X,X);if(!n.visible)return null;var o=((e=n.error)===null||e===void 0?void 0:e.name)||"Error";return a.jsx(De,{children:a.jsxs(l,{className:"pointer-events-none fixed inset-0 z-[2147483646]",children:[a.jsx(l,{className:"pointer-events-auto fixed bottom-5 left-5",children:a.jsx(C,{variant:"outline",size:"icon",className:h("h-11 w-11 rounded-full shadow-md transition-transform"),style:{backgroundColor:"hsl(359, 100%, 97%)",borderColor:"hsl(359, 100%, 94%)",color:U},onClick:function(){return Y(!n.open)},children:a.jsx(Ce,{size:22,color:U})})}),n.open&&a.jsx(l,{className:"pointer-events-none fixed inset-0 bg-white bg-opacity-15 supports-[backdrop-filter]:backdrop-blur-md",children:a.jsx(l,{className:"absolute inset-0 flex items-center justify-center px-4 py-4",children:a.jsx(l,{className:"w-full max-w-md",style:{width:"min(calc(100vw - 32px), var(--h5-phone-width, 390px))",height:"min(calc(100vh - 32px), 900px)"},children:a.jsx(Q,{className:h("pointer-events-auto h-full rounded-2xl border border-border bg-background text-foreground shadow-2xl"),children:a.jsxs(l,{className:"relative flex h-full flex-col",children:[a.jsxs(Z,{className:"gap-2 p-4 pb-2",children:[a.jsxs(l,{className:"flex items-start justify-between gap-3",children:[a.jsxs(l,{className:"flex flex-wrap items-center gap-2",children:[a.jsx(A,{variant:"destructive",className:"border-none bg-red-500 px-3 py-1 text-xs font-medium text-white",children:"Runtime Error"}),a.jsx(A,{variant:"outline",className:"px-3 py-1 text-xs",children:n.source})]}),a.jsxs(l,{className:"flex shrink-0 items-center gap-1",children:[a.jsx(C,{variant:"ghost",size:"icon",className:"h-8 w-8 rounded-full",onClick:function(){return window.location.reload()},children:a.jsx(Ee,{size:15,color:"inherit"})}),a.jsx(C,{variant:"ghost",size:"icon",className:"h-8 w-8 rounded-full",onClick:function(){return Y(!1)},children:a.jsx(Ne,{size:17,color:"inherit"})})]})]}),a.jsxs(l,{className:"flex items-center justify-between gap-3",children:[a.jsx(ee,{className:"text-left text-lg",children:o}),a.jsxs(C,{variant:"outline",size:"sm",className:"shrink-0 rounded-lg",onClick:(function(){var i=E(g().m(function f(){var u;return g().w(function(m){for(;;)switch(m.n){case 0:return m.n=1,pr(n.report);case 1:if(u=m.v,!u){m.n=2;break}return $.success("已复制错误信息",{description:"可发送给 Agent 进行自动修复",position:"top-center"}),m.a(2);case 2:$.warning("复制失败",{description:"请直接选中文本后手动复制。",position:"top-center"});case 3:return m.a(2)}},f)}));function s(){return i.apply(this,arguments)}return s})(),children:[a.jsx(je,{size:15,color:"inherit"}),a.jsx(l,{children:"复制错误"})]})]})]}),a.jsx(re,{className:"min-h-0 flex-1 overflow-hidden px-4 pb-4 pt-2",children:a.jsxs(l,{className:"flex h-full min-h-0 flex-col gap-2",children:[a.jsxs(l,{className:"flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border px-3 py-2 text-sm",children:[a.jsxs(l,{className:"flex items-center gap-2",children:[a.jsx(l,{className:"text-muted-foreground",children:"Error"}),a.jsx(l,{className:"font-medium text-foreground",children:((r=n.error)===null||r===void 0?void 0:r.name)||"Error"})]}),a.jsx(l,{className:"h-4 w-px bg-border"}),a.jsxs(l,{className:"flex items-center gap-2",children:[a.jsx(l,{className:"text-muted-foreground",children:"Source"}),a.jsx(l,{className:"font-medium text-foreground",children:n.source})]})]}),a.jsxs(l,{className:"min-h-0 flex flex-1 flex-col overflow-hidden rounded-xl border border-border bg-black text-white",children:[a.jsxs(l,{className:"flex items-center justify-between border-b border-white border-opacity-10 px-3 py-3",children:[a.jsx(l,{className:"text-xs font-medium uppercase tracking-wide text-zinc-400",children:"Full Report"}),a.jsx(A,{variant:"outline",className:"border-zinc-700 bg-transparent px-2 py-1 text-xs text-zinc-400",children:n.timestamp})]}),a.jsx(ne,{className:"min-h-0 flex-1 w-full",orientation:"both",children:a.jsx(l,{className:"inline-block min-w-full whitespace-pre px-3 py-3 pb-8 font-mono text-xs leading-6 text-zinc-200",children:n.report})})]})]})})]})})})})})]})})},xr=(function(t){function e(){var r;Fe(this,e);for(var n=arguments.length,o=new Array(n),i=0;i<n;i++)o[i]=arguments[i];return r=Se(this,e,[].concat(o)),r.state={error:null},r}return ye(e,t),we(e,[{key:"componentDidUpdate",value:function(n){this.state.error&&n.children!==this.props.children&&this.setState({error:null})}},{key:"componentDidCatch",value:function(n,o){R(n,{source:"React Error Boundary",componentStack:o.componentStack||""})}},{key:"render",value:function(){return a.jsxs(a.Fragment,{children:[a.jsx(br,{}),this.state.error?null:this.props.children]})}}],[{key:"getDerivedStateFromError",value:function(n){return{error:n}}}])})(c.Component),yr=function(e){var r=e.children;return a.jsx(xr,{children:r})},wr=function(e){var r=e.children;return gr(),x.useLaunch(function(){Me(),$e()}),a.jsx(yr,{children:a.jsx(qe,{children:r})})},Cr=function(e){var r=e.children;return a.jsxs(ke,{defaultColor:"#000",defaultSize:24,children:[a.jsx(wr,{children:r}),a.jsx(Re,{})]})},k=q.__taroAppConfig={router:{mode:"hash"},pages:["pages/sandplay/index","pages/sandplay-room/index","pages/sandplay-record/index"],window:{backgroundTextStyle:"light",navigationBarBackgroundColor:"#0F3D2E",navigationBarTitleText:"小物件摆台",navigationBarTextStyle:"white"}};k.routes=[Object.assign({path:"pages/sandplay/index",load:(function(){var t=E(g().m(function r(n,o){var i;return g().w(function(s){for(;;)switch(s.n){case 0:return s.n=1,T(()=>import("./index.72e24238.js"),["./index.72e24238.js","./vendors.80d77c85.js","../css/vendors.8886af03.css","./common.e182e1f0.js"],import.meta.url);case 1:return i=s.v,s.a(2,[i,n,o])}},r)}));function e(r,n){return t.apply(this,arguments)}return e})()},{navigationBarTitleText:"小物件摆台"}),Object.assign({path:"pages/sandplay-room/index",load:(function(){var t=E(g().m(function r(n,o){var i;return g().w(function(s){for(;;)switch(s.n){case 0:return s.n=1,T(()=>import("./index.ff5b0bd2.js"),["./index.ff5b0bd2.js","./vendors.80d77c85.js","../css/vendors.8886af03.css","./common.e182e1f0.js"],import.meta.url);case 1:return i=s.v,s.a(2,[i,n,o])}},r)}));function e(r,n){return t.apply(this,arguments)}return e})()},{navigationStyle:"custom",navigationBarTitleText:"小物件摆台",disableScroll:!0}),Object.assign({path:"pages/sandplay-record/index",load:(function(){var t=E(g().m(function r(n,o){var i;return g().w(function(s){for(;;)switch(s.n){case 0:return s.n=1,T(()=>import("./index.0791bae0.js"),["./index.0791bae0.js","./vendors.80d77c85.js","../css/vendors.8886af03.css","./common.e182e1f0.js"],import.meta.url);case 1:return i=s.v,s.a(2,[i,n,o])}},r)}));function e(r,n){return t.apply(this,arguments)}return e})()},{navigationBarTitleText:"记录详情"})];Object.assign(J,{findDOMNode:_.findDOMNode,render:_.render,unstable_batchedUpdates:_.unstable_batchedUpdates});Be();var Er=_e(Cr,K,J,k),Nr=Te({window:q});Ae(k);He(Nr,Er,k,K);Pe({designWidth:750,deviceRatio:{375:2,640:1.17,750:1,828:.905},baseFontSize:20,unitPrecision:void 0,targetUnit:void 0});
