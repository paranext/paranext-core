import{r as c,j as o,b as Ee,e as Ne}from"./iframe-BqVhymvD.js";import{c as Ae}from"./utils-Dvaozg0g.js";import{c as fe}from"./index-BdQq_4o_.js";import{u as Ie,c as _}from"./index-B9ibTAxE.js";import{u as E}from"./index-C2V3EPPW.js";import{c as Me}from"./index-DyTyIAGl.js";import{c as ke,u as Te}from"./index-Bw6j6SEk.js";import{u as Be}from"./index-Dw6r5WjE.js";import{u as Ke}from"./index-1_eQXerM.js";import{P as k}from"./index-CGGfckMq.js";import"./preload-helper-Dp1pzeXC.js";import"./index-ZxI48_mX.js";var pe=["PageUp","PageDown"],we=["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"],he={"from-left":["Home","PageDown","ArrowDown","ArrowLeft"],"from-right":["Home","PageDown","ArrowDown","ArrowRight"],"from-bottom":["Home","PageDown","ArrowDown","ArrowLeft"],"from-top":["Home","PageDown","ArrowUp","ArrowLeft"]},N="Slider",[$,ze,Oe]=ke(N),[ge]=Me(N,[Oe]),[Fe,F]=ge(N),ve=c.forwardRef((e,t)=>{const{name:n,min:r=0,max:s=100,step:d=1,orientation:a="horizontal",disabled:i=!1,minStepsBetweenThumbs:u=0,defaultValue:p=[r],value:g,onValueChange:l=()=>{},onValueCommit:m=()=>{},inverted:x=!1,form:y,...v}=e,w=c.useRef(new Set),f=c.useRef(0),b=a==="horizontal"?He:Ue,[h=[],A]=Ie({prop:g,defaultProp:p,onChange:S=>{var D;(D=[...w.current][f.current])==null||D.focus(),l(S)}}),U=c.useRef(h);function L(S){const V=qe(h,S);I(S,V)}function _e(S){I(S,f.current)}function je(){const S=U.current[f.current];h[f.current]!==S&&m(h)}function I(S,V,{commit:D}={commit:!1}){const W=Qe(d),Y=Ze(Math.round((S-r)/d)*d+r,W),M=fe(Y,[r,s]);A((P=[])=>{const R=$e(P,M,V);if(Je(R,u*d)){f.current=R.indexOf(M);const J=String(R)!==String(P);return J&&D&&m(R),J?R:P}else return P})}return o.jsx(Fe,{scope:e.__scopeSlider,name:n,disabled:i,min:r,max:s,valueIndexToChangeRef:f,thumbs:w.current,values:h,orientation:a,form:y,children:o.jsx($.Provider,{scope:e.__scopeSlider,children:o.jsx($.Slot,{scope:e.__scopeSlider,children:o.jsx(b,{"aria-disabled":i,"data-disabled":i?"":void 0,...v,ref:t,onPointerDown:_(v.onPointerDown,()=>{i||(U.current=h)}),min:r,max:s,inverted:x,onSlideStart:i?void 0:L,onSlideMove:i?void 0:_e,onSlideEnd:i?void 0:je,onHomeKeyDown:()=>!i&&I(r,0,{commit:!0}),onEndKeyDown:()=>!i&&I(s,h.length-1,{commit:!0}),onStepKeyDown:({event:S,direction:V})=>{if(!i){const Y=pe.includes(S.key)||S.shiftKey&&we.includes(S.key)?10:1,M=f.current,P=h[M],R=d*Y*V;I(P+R,M,{commit:!0})}}})})})})});ve.displayName=N;var[xe,be]=ge(N,{startEdge:"left",endEdge:"right",size:"width",direction:1}),He=c.forwardRef((e,t)=>{const{min:n,max:r,dir:s,inverted:d,onSlideStart:a,onSlideMove:i,onSlideEnd:u,onStepKeyDown:p,...g}=e,[l,m]=c.useState(null),x=E(t,b=>m(b)),y=c.useRef(void 0),v=Te(s),w=v==="ltr",f=w&&!d||!w&&d;function C(b){const h=y.current||l.getBoundingClientRect(),A=[0,h.width],L=G(A,f?[n,r]:[r,n]);return y.current=h,L(b-h.left)}return o.jsx(xe,{scope:e.__scopeSlider,startEdge:f?"left":"right",endEdge:f?"right":"left",direction:f?1:-1,size:"width",children:o.jsx(Se,{dir:v,"data-orientation":"horizontal",...g,ref:x,style:{...g.style,"--radix-slider-thumb-transform":"translateX(-50%)"},onSlideStart:b=>{const h=C(b.clientX);a==null||a(h)},onSlideMove:b=>{const h=C(b.clientX);i==null||i(h)},onSlideEnd:()=>{y.current=void 0,u==null||u()},onStepKeyDown:b=>{const A=he[f?"from-left":"from-right"].includes(b.key);p==null||p({event:b,direction:A?-1:1})}})})}),Ue=c.forwardRef((e,t)=>{const{min:n,max:r,inverted:s,onSlideStart:d,onSlideMove:a,onSlideEnd:i,onStepKeyDown:u,...p}=e,g=c.useRef(null),l=E(t,g),m=c.useRef(void 0),x=!s;function y(v){const w=m.current||g.current.getBoundingClientRect(),f=[0,w.height],b=G(f,x?[r,n]:[n,r]);return m.current=w,b(v-w.top)}return o.jsx(xe,{scope:e.__scopeSlider,startEdge:x?"bottom":"top",endEdge:x?"top":"bottom",size:"height",direction:x?1:-1,children:o.jsx(Se,{"data-orientation":"vertical",...p,ref:l,style:{...p.style,"--radix-slider-thumb-transform":"translateY(50%)"},onSlideStart:v=>{const w=y(v.clientY);d==null||d(w)},onSlideMove:v=>{const w=y(v.clientY);a==null||a(w)},onSlideEnd:()=>{m.current=void 0,i==null||i()},onStepKeyDown:v=>{const f=he[x?"from-bottom":"from-top"].includes(v.key);u==null||u({event:v,direction:f?-1:1})}})})}),Se=c.forwardRef((e,t)=>{const{__scopeSlider:n,onSlideStart:r,onSlideMove:s,onSlideEnd:d,onHomeKeyDown:a,onEndKeyDown:i,onStepKeyDown:u,...p}=e,g=F(N,n);return o.jsx(k.span,{...p,ref:t,onKeyDown:_(e.onKeyDown,l=>{l.key==="Home"?(a(l),l.preventDefault()):l.key==="End"?(i(l),l.preventDefault()):pe.concat(we).includes(l.key)&&(u(l),l.preventDefault())}),onPointerDown:_(e.onPointerDown,l=>{const m=l.target;m.setPointerCapture(l.pointerId),l.preventDefault(),g.thumbs.has(m)?m.focus():r(l)}),onPointerMove:_(e.onPointerMove,l=>{l.target.hasPointerCapture(l.pointerId)&&s(l)}),onPointerUp:_(e.onPointerUp,l=>{const m=l.target;m.hasPointerCapture(l.pointerId)&&(m.releasePointerCapture(l.pointerId),d(l))})})}),ye="SliderTrack",Ve=c.forwardRef((e,t)=>{const{__scopeSlider:n,...r}=e,s=F(ye,n);return o.jsx(k.span,{"data-disabled":s.disabled?"":void 0,"data-orientation":s.orientation,...r,ref:t})});Ve.displayName=ye;var X="SliderRange",Re=c.forwardRef((e,t)=>{const{__scopeSlider:n,...r}=e,s=F(X,n),d=be(X,n),a=c.useRef(null),i=E(t,a),u=s.values.length,p=s.values.map(m=>Pe(m,s.min,s.max)),g=u>1?Math.min(...p):0,l=100-Math.max(...p);return o.jsx(k.span,{"data-orientation":s.orientation,"data-disabled":s.disabled?"":void 0,...r,ref:i,style:{...e.style,[d.startEdge]:g+"%",[d.endEdge]:l+"%"}})});Re.displayName=X;var q="SliderThumb",Ce=c.forwardRef((e,t)=>{const n=ze(e.__scopeSlider),[r,s]=c.useState(null),d=E(t,i=>s(i)),a=c.useMemo(()=>r?n().findIndex(i=>i.ref.current===r):-1,[n,r]);return o.jsx(Le,{...e,ref:d,index:a})}),Le=c.forwardRef((e,t)=>{const{__scopeSlider:n,index:r,name:s,...d}=e,a=F(q,n),i=be(q,n),[u,p]=c.useState(null),g=E(t,C=>p(C)),l=u?a.form||!!u.closest("form"):!0,m=Ke(u),x=a.values[r],y=x===void 0?0:Pe(x,a.min,a.max),v=Xe(r,a.values.length),w=m==null?void 0:m[i.size],f=w?Ge(w,y,i.direction):0;return c.useEffect(()=>{if(u)return a.thumbs.add(u),()=>{a.thumbs.delete(u)}},[u,a.thumbs]),o.jsxs("span",{style:{transform:"var(--radix-slider-thumb-transform)",position:"absolute",[i.startEdge]:`calc(${y}% + ${f}px)`},children:[o.jsx($.ItemSlot,{scope:e.__scopeSlider,children:o.jsx(k.span,{role:"slider","aria-label":e["aria-label"]||v,"aria-valuemin":a.min,"aria-valuenow":x,"aria-valuemax":a.max,"aria-orientation":a.orientation,"data-orientation":a.orientation,"data-disabled":a.disabled?"":void 0,tabIndex:a.disabled?void 0:0,...d,ref:g,style:x===void 0?{display:"none"}:e.style,onFocus:_(e.onFocus,()=>{a.valueIndexToChangeRef.current=r})})}),l&&o.jsx(De,{name:s??(a.name?a.name+(a.values.length>1?"[]":""):void 0),form:a.form,value:x},r)]})});Ce.displayName=q;var Ye="RadioBubbleInput",De=c.forwardRef(({__scopeSlider:e,value:t,...n},r)=>{const s=c.useRef(null),d=E(s,r),a=Be(t);return c.useEffect(()=>{const i=s.current;if(!i)return;const u=window.HTMLInputElement.prototype,g=Object.getOwnPropertyDescriptor(u,"value").set;if(a!==t&&g){const l=new Event("input",{bubbles:!0});g.call(i,t),i.dispatchEvent(l)}},[a,t]),o.jsx(k.input,{style:{display:"none"},...n,ref:d,defaultValue:t})});De.displayName=Ye;function $e(e=[],t,n){const r=[...e];return r[n]=t,r.sort((s,d)=>s-d)}function Pe(e,t,n){const d=100/(n-t)*(e-t);return fe(d,[0,100])}function Xe(e,t){return t>2?`Value ${e+1} of ${t}`:t===2?["Minimum","Maximum"][e]:void 0}function qe(e,t){if(e.length===1)return 0;const n=e.map(s=>Math.abs(s-t)),r=Math.min(...n);return n.indexOf(r)}function Ge(e,t,n){const r=e/2,d=G([0,50],[0,r]);return(r-d(t)*n)*n}function We(e){return e.slice(0,-1).map((t,n)=>e[n+1]-t)}function Je(e,t){if(t>0){const n=We(e);return Math.min(...n)>=t}return!0}function G(e,t){return n=>{if(e[0]===e[1]||t[0]===t[1])return t[0];const r=(t[1]-t[0])/(e[1]-e[0]);return t[0]+r*(n-e[0])}}function Qe(e){return(String(e).split(".")[1]||"").length}function Ze(e,t){const n=Math.pow(10,t);return Math.round(e*n)/n}var et=ve,tt=Ve,nt=Re,rt=Ce;function j({className:e,defaultValue:t,value:n,min:r=0,max:s=100,...d}){const a=Ee(),i=Ne.useMemo(()=>Array.isArray(n)?n:Array.isArray(t)?t:[r,s],[n,t,r,s]);return o.jsxs(et,{"data-slot":"slider",defaultValue:t,value:n,min:r,max:s,className:Ae("pr-twp tw:relative tw:flex tw:w-full tw:touch-none tw:items-center tw:select-none tw:data-disabled:opacity-50 tw:data-vertical:h-full tw:data-vertical:min-h-40 tw:data-vertical:w-auto tw:data-vertical:flex-col",e),dir:a,...d,children:[o.jsx(tt,{"data-slot":"slider-track",className:"tw:relative tw:grow tw:overflow-hidden tw:rounded-full tw:bg-muted tw:data-horizontal:h-1 tw:data-horizontal:w-full tw:data-vertical:h-full tw:data-vertical:w-1",children:o.jsx(nt,{"data-slot":"slider-range",className:"tw:absolute tw:bg-primary tw:select-none tw:data-horizontal:h-full tw:data-vertical:w-full"})}),Array.from({length:i.length},(u,p)=>o.jsx(rt,{"data-slot":"slider-thumb",className:"tw:relative tw:block tw:size-3 tw:shrink-0 tw:rounded-full tw:border tw:border-ring tw:bg-white tw:ring-ring/50 tw:transition-[color,box-shadow] tw:select-none tw:after:absolute tw:after:-inset-2 tw:hover:ring-3 tw:focus-visible:ring-3 tw:focus-visible:outline-hidden tw:active:ring-3 tw:disabled:pointer-events-none tw:disabled:opacity-50"},p))]})}j.__docgenInfo={description:`The Slider component is an input where the user selects a value from within a given range. This
component is built on Radix UI primitives and styled with Shadcn UI.

@see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/slider}
@see Radix UI Documentation: {@link https://www.radix-ui.com/primitives/docs/components/slider}`,methods:[],displayName:"Slider",props:{min:{defaultValue:{value:"0",computed:!1},required:!1},max:{defaultValue:{value:"100",computed:!1},required:!1}}};const{fn:H}=__STORYBOOK_MODULE_TEST__,ht={title:"Shadcn/Slider",component:j,tags:["autodocs"],argTypes:{min:{control:{type:"number"}},max:{control:{type:"number"}},step:{control:{type:"number"}},disabled:{control:"boolean"},onValueChange:{action:"value changed"}}},T={args:{defaultValue:[50],min:0,max:100,step:1,onValueChange:H()}},B={args:{defaultValue:[25,75],min:0,max:100,step:1,onValueChange:H()},parameters:{docs:{description:{story:"A slider with dual handles for selecting a range."}}}},K={args:{defaultValue:[50],disabled:!0,min:0,max:100,step:1,onValueChange:H()},parameters:{docs:{description:{story:"A disabled slider that cannot be interacted with."}}}},z={render:()=>{const[e,t]=c.useState([40]),[n,r]=c.useState([20,80]);return o.jsxs("div",{className:"tw:w-80 tw:space-y-6",children:[o.jsxs("div",{children:[o.jsx("label",{htmlFor:"single-slider",className:"tw:mb-2 tw:block tw:text-sm tw:font-medium",children:"Single Value"}),o.jsx(j,{id:"single-slider",value:e,onValueChange:t,max:100,step:1}),o.jsxs("div",{className:"tw:mt-1 tw:text-sm tw:text-muted-foreground",children:["Value: ",e[0]]})]}),o.jsxs("div",{children:[o.jsx("label",{htmlFor:"range-slider",className:"tw:mb-2 tw:block tw:text-sm tw:font-medium",children:"Range Selection"}),o.jsx(j,{id:"range-slider",value:n,onValueChange:r,max:100,step:1}),o.jsxs("div",{className:"tw:mt-1 tw:text-sm tw:text-muted-foreground",children:["Range: ",n[0]," - ",n[1]]})]}),o.jsxs("div",{children:[o.jsx("label",{htmlFor:"disabled-slider",className:"tw:mb-2 tw:block tw:text-sm tw:font-medium",children:"Disabled"}),o.jsx(j,{id:"disabled-slider",defaultValue:[50],disabled:!0,max:100,step:1})]})]})},parameters:{docs:{description:{story:"Different slider variants showing single value, range, and disabled states."}}}},O={render:e=>{const[t,n]=c.useState([33]),r=s=>{var d;n(s),(d=e.onValueChange)==null||d.call(e,s)};return o.jsxs("div",{className:"tw:w-80 tw:space-y-4",children:[o.jsx(j,{...e,value:t,onValueChange:r}),o.jsxs("div",{className:"tw:text-sm tw:text-muted-foreground",children:["Current value: ",o.jsx("code",{children:t[0]})]})]})},args:{min:0,max:100,step:1,onValueChange:H()},parameters:{docs:{description:{story:"An interactive slider that shows the current value, similar to the original example."}}}};var Q,Z,ee;T.parameters={...T.parameters,docs:{...(Q=T.parameters)==null?void 0:Q.docs,source:{originalSource:`{
  args: {
    defaultValue: [50],
    min: 0,
    max: 100,
    step: 1,
    onValueChange: fn()
  }
}`,...(ee=(Z=T.parameters)==null?void 0:Z.docs)==null?void 0:ee.source}}};var te,ne,re;B.parameters={...B.parameters,docs:{...(te=B.parameters)==null?void 0:te.docs,source:{originalSource:`{
  args: {
    defaultValue: [25, 75],
    min: 0,
    max: 100,
    step: 1,
    onValueChange: fn()
  },
  parameters: {
    docs: {
      description: {
        story: 'A slider with dual handles for selecting a range.'
      }
    }
  }
}`,...(re=(ne=B.parameters)==null?void 0:ne.docs)==null?void 0:re.source}}};var ae,se,oe;K.parameters={...K.parameters,docs:{...(ae=K.parameters)==null?void 0:ae.docs,source:{originalSource:`{
  args: {
    defaultValue: [50],
    disabled: true,
    min: 0,
    max: 100,
    step: 1,
    onValueChange: fn()
  },
  parameters: {
    docs: {
      description: {
        story: 'A disabled slider that cannot be interacted with.'
      }
    }
  }
}`,...(oe=(se=K.parameters)==null?void 0:se.docs)==null?void 0:oe.source}}};var ie,le,de;z.parameters={...z.parameters,docs:{...(ie=z.parameters)==null?void 0:ie.docs,source:{originalSource:`{
  render: () => {
    const [value1, setValue1] = useState([40]);
    const [value2, setValue2] = useState([20, 80]);
    return <div className="tw:w-80 tw:space-y-6">
        <div>
          <label htmlFor="single-slider" className="tw:mb-2 tw:block tw:text-sm tw:font-medium">
            Single Value
          </label>
          <Slider id="single-slider" value={value1} onValueChange={setValue1} max={100} step={1} />
          <div className="tw:mt-1 tw:text-sm tw:text-muted-foreground">Value: {value1[0]}</div>
        </div>
        <div>
          <label htmlFor="range-slider" className="tw:mb-2 tw:block tw:text-sm tw:font-medium">
            Range Selection
          </label>
          <Slider id="range-slider" value={value2} onValueChange={setValue2} max={100} step={1} />
          <div className="tw:mt-1 tw:text-sm tw:text-muted-foreground">
            Range: {value2[0]} - {value2[1]}
          </div>
        </div>
        <div>
          <label htmlFor="disabled-slider" className="tw:mb-2 tw:block tw:text-sm tw:font-medium">
            Disabled
          </label>
          <Slider id="disabled-slider" defaultValue={[50]} disabled max={100} step={1} />
        </div>
      </div>;
  },
  parameters: {
    docs: {
      description: {
        story: 'Different slider variants showing single value, range, and disabled states.'
      }
    }
  }
}`,...(de=(le=z.parameters)==null?void 0:le.docs)==null?void 0:de.source}}};var ce,ue,me;O.parameters={...O.parameters,docs:{...(ce=O.parameters)==null?void 0:ce.docs,source:{originalSource:`{
  render: args => {
    const [value, setValue] = useState([33]);
    const handleValueChange = (newValue: number[]) => {
      setValue(newValue);
      args.onValueChange?.(newValue);
    };
    return <div className="tw:w-80 tw:space-y-4">
        <Slider {...args} value={value} onValueChange={handleValueChange} />
        <div className="tw:text-sm tw:text-muted-foreground">
          Current value: <code>{value[0]}</code>
        </div>
      </div>;
  },
  args: {
    min: 0,
    max: 100,
    step: 1,
    onValueChange: fn()
  },
  parameters: {
    docs: {
      description: {
        story: 'An interactive slider that shows the current value, similar to the original example.'
      }
    }
  }
}`,...(me=(ue=O.parameters)==null?void 0:ue.docs)==null?void 0:me.source}}};const gt=["Default","Range","Disabled","Variants","Interactive"];export{T as Default,K as Disabled,O as Interactive,B as Range,z as Variants,gt as __namedExportsOrder,ht as default};
