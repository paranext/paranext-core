import{r as g,j as n}from"./iframe-m6PJQqMq.js";import{n as Z}from"./index-Djqx9YCk.js";import{c as $}from"./utils-Dvaozg0g.js";import{Z as M}from"./z-index-BnRf5LmQ.js";import{S as X,a as Q,b as ee,c as ae,d as ne}from"./select-rAkd97YH.js";import{L as se}from"./label-CdQsU2a9.js";import"./preload-helper-Dp1pzeXC.js";import"./index.es-CMr98bIc.js";import"./index-oeFolKwe.js";import"./index-D_iAePuV.js";import"./use-dismiss-on-window-blur.hook-BSfhihfv.js";import"./IconSelector-DLjyk82i.js";import"./createReactComponent-B6tAAxMm.js";import"./IconCheck-BaC-6Bnw.js";import"./index-BdQq_4o_.js";import"./index-DUw90WEm.js";import"./index-_xT1Ak5v.js";import"./index-DSwjgdiN.js";import"./index-B8MY6NrV.js";import"./index-CZqs6PhH.js";import"./index-CBT_9tS6.js";import"./index-WloPJtP_.js";import"./index-DBuqPY7V.js";import"./index-BqNCpdAq.js";import"./index-C9QEkq5Z.js";import"./index-B-YwZbYZ.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-Cg64HUNu.js";import"./index-C1NN-726.js";import"./index-C9eupDmV.js";const te=(a,s)=>a[s]??s;function k({knownUiLanguages:a,primaryLanguage:s="en",fallbackLanguages:t=[],onLanguagesChange:u,onPrimaryLanguageChange:c,onFallbackLanguagesChange:m,localizedStrings:y,className:b,id:S,disabled:o=!1}){const B=te(y,"%settings_uiLanguageSelector_fallbackLanguages%"),[H,w]=g.useState(!1),Y=e=>{c&&c(e),u&&u([e,...t.filter(i=>i!==e)]),m&&t.find(i=>i===e)&&m([...t.filter(i=>i!==e)]),w(!1)},_=(e,i)=>{var z,j,T,v,N,I;const U=i!==e?((j=(z=a[e])==null?void 0:z.uiNames)==null?void 0:j[i])??((v=(T=a[e])==null?void 0:T.uiNames)==null?void 0:v.en):void 0;return U?`${(N=a[e])==null?void 0:N.autonym} (${U})`:(I=a[e])==null?void 0:I.autonym};return n.jsxs("div",{id:S,className:$("pr-twp tw:max-w-sm",b),children:[n.jsxs(X,{name:"uiLanguage",value:s,onValueChange:Y,open:H,onOpenChange:e=>w(e),disabled:o,children:[n.jsx(Q,{children:n.jsx(ee,{})}),n.jsx(ae,{style:{zIndex:M},children:Object.keys(a).map(e=>n.jsx(ne,{value:e,children:_(e,s)},e))})]}),s!=="en"&&n.jsx("div",{className:"tw:pt-3",children:n.jsx(se,{className:"tw:font-normal tw:text-muted-foreground",children:Z(B,{fallbackLanguages:(t==null?void 0:t.length)>0?t.map(e=>_(e,s)).join(", "):a.en.autonym})})})]})}k.__docgenInfo={description:`A component for selecting the user interface language and managing fallback languages. Allows
users to choose a primary UI language and optionally select fallback languages.

@param {UiLanguageSelectorProps} props - The props for the component.`,methods:[],displayName:"UiLanguageSelector",props:{knownUiLanguages:{required:!0,tsType:{name:"Record",elements:[{name:"string"},{name:"signature",type:"object",raw:`{
  /** The name of the language to be displayed (in its native script) */
  autonym: string;
  /**
   * The name of the language in other languages, so that the language can also be displayed in the
   * current UI language, if known.
   */
  uiNames?: Record<string, string>;
  /**
   * Other known names of the language (for searching). This can include pejorative names and should
   * never be displayed unless typed by the user.
   */
  otherNames?: string[];
}`,signature:{properties:[{key:"autonym",value:{name:"string",required:!0},description:"The name of the language to be displayed (in its native script)"},{key:"uiNames",value:{name:"Record",elements:[{name:"string"},{name:"string"}],raw:"Record<string, string>",required:!1},description:`The name of the language in other languages, so that the language can also be displayed in the
current UI language, if known.`},{key:"otherNames",value:{name:"Array",elements:[{name:"string"}],raw:"string[]",required:!1},description:`Other known names of the language (for searching). This can include pejorative names and should
never be displayed unless typed by the user.`}]}}],raw:"Record<string, LanguageInfo>"},description:"Full set of known languages to display. The keys are valid BCP-47 tags."},primaryLanguage:{required:!1,tsType:{name:"string"},description:"IETF BCP-47 language tag of the current primary UI language. `undefined` => 'en'",defaultValue:{value:"'en'",computed:!1}},fallbackLanguages:{required:!1,tsType:{name:"union",raw:"string[] | undefined",elements:[{name:"Array",elements:[{name:"string"}],raw:"string[]"},{name:"undefined"}]},description:`Ordered list of fallback language tags to use if the localization key can't be found in the
current primary UI language. This list never contains English ('en') because it is the ultimate
fallback.`,defaultValue:{value:"[]",computed:!1}},onLanguagesChange:{required:!1,tsType:{name:"signature",type:"function",raw:"(newUiLanguages: string[]) => void",signature:{arguments:[{type:{name:"Array",elements:[{name:"string"}],raw:"string[]"},name:"newUiLanguages"}],return:{name:"void"}}},description:`Handler for when either the primary or the fallback languages change (or both). For this
handler, the primary UI language is the first one in the array, followed by the fallback
languages in order of decreasing preference.`},onPrimaryLanguageChange:{required:!1,tsType:{name:"signature",type:"function",raw:"(newPrimaryUiLanguage: string) => void",signature:{arguments:[{type:{name:"string"},name:"newPrimaryUiLanguage"}],return:{name:"void"}}},description:"Handler for the primary language changes."},onFallbackLanguagesChange:{required:!1,tsType:{name:"signature",type:"function",raw:"(newFallbackLanguages: string[]) => void",signature:{arguments:[{type:{name:"Array",elements:[{name:"string"}],raw:"string[]"},name:"newFallbackLanguages"}],return:{name:"void"}}},description:`Handler for when the fallback languages change. The array contains the fallback languages in
order of decreasing preference.`},localizedStrings:{required:!0,tsType:{name:"signature",type:"object",raw:`{
  [localizedUiLanguageSelectorKey in (typeof UI_LANGUAGE_SELECTOR_STRING_KEYS)[number]]?: LocalizedStringValue;
}`,signature:{properties:[{key:{name:"unknown[number]",raw:"(typeof UI_LANGUAGE_SELECTOR_STRING_KEYS)[number]",required:!1},value:{name:"LocalizedStringValue"}}]}},description:`Map whose keys are localized string keys as contained in UI_LANGUAGE_SELECTOR_STRING_KEYS and
whose values are the localized strings (in the current UI language).`},className:{required:!1,tsType:{name:"string"},description:"Additional css classes to help with unique styling of the control"},id:{required:!1,tsType:{name:"string"},description:"Optional id for the root element"},disabled:{required:!1,tsType:{name:"boolean"},description:"When true, the language cannot be changed. Defaults to `false`.",defaultValue:{value:"false",computed:!1}}}};const r={en:{autonym:"English",uiNames:{es:"Inglés",fr:"Anglais",de:"Englisch"}},es:{autonym:"Español",uiNames:{en:"Spanish",fr:"Espagnol",de:"Spanisch"}},fr:{autonym:"Français",uiNames:{en:"French",es:"Francés",de:"Französisch"}},de:{autonym:"Deutsch",uiNames:{en:"German",es:"Alemán",fr:"Allemand"}},pt:{autonym:"Português",uiNames:{en:"Portuguese",es:"Portugués",fr:"Portugais",de:"Portugiesisch"}},"zh-hans":{autonym:"简体中文",uiNames:{en:"Chinese (Simplified)",es:"Chino (Simplificado)",fr:"Chinois (Simplifié)"}},"zh-hant":{autonym:"繁體中文",uiNames:{en:"Chinese (Traditional)",es:"Chino (Tradicional)",fr:"Chinois (Traditionnel)"}},ja:{autonym:"日本語",uiNames:{en:"Japanese",es:"Japonés",fr:"Japonais",de:"Japanisch"}},ko:{autonym:"한국어",uiNames:{en:"Korean",es:"Coreano",fr:"Coréen",de:"Koreanisch"}},ar:{autonym:"العربية",uiNames:{en:"Arabic",es:"Árabe",fr:"Arabe",de:"Arabisch"}}},re=a=>{console.log("Languages changed to:",a)};function l({initialPrimaryLanguage:a="en",initialFallbackLanguages:s=[],...t}){const[u,c]=g.useState(a),[m,y]=g.useState(s),b=g.useCallback(o=>{c(o),console.log("Primary language changed to:",o)},[]),S=g.useCallback(o=>{y(o),console.log("Fallback languages changed to:",o)},[]);return n.jsx(k,{...t,primaryLanguage:u,fallbackLanguages:m,onLanguagesChange:re,onPrimaryLanguageChange:b,onFallbackLanguagesChange:S})}const Pe={title:"Advanced/UI Language Selector",component:k,tags:["autodocs"],decorators:[a=>n.jsx("div",{className:"tw:max-w-md tw:p-4",children:n.jsx(a,{})})]},d={render:()=>n.jsx(l,{knownUiLanguages:r,localizedStrings:{"%settings_uiLanguageSelector_fallbackLanguages%":"Fallback languages"}}),parameters:{docs:{description:{story:"A language selector component for changing the UI language."}}}},p={render:()=>n.jsx(l,{knownUiLanguages:r,initialPrimaryLanguage:"es",initialFallbackLanguages:["en","pt"],localizedStrings:{"%settings_uiLanguageSelector_fallbackLanguages%":"Idiomas de respaldo de Interfaz"}}),parameters:{docs:{description:{story:"Language selector with Spanish primary and English/Portuguese fallback languages."}}}},h={render:()=>n.jsx(l,{knownUiLanguages:r,initialPrimaryLanguage:"es",initialFallbackLanguages:["en"],localizedStrings:{"%settings_uiLanguageSelector_fallbackLanguages%":"Fallback languages"},disabled:!0}),parameters:{docs:{description:{story:"Language selector that shows the current languages but cannot be changed."}}}},f={render:()=>{const a=Object.fromEntries(Object.entries(r).slice(0,4));return n.jsx(l,{knownUiLanguages:a,localizedStrings:{"%settings_uiLanguageSelector_fallbackLanguages%":"Fallback Languages"}})},parameters:{docs:{description:{story:"Language selector with a limited set of available languages."}}}},L={render:()=>{const a={"zh-hans":r["zh-hans"],"zh-hant":r["zh-hant"],ja:r.ja,ko:r.ko,en:r.en};return n.jsx(l,{knownUiLanguages:a,initialPrimaryLanguage:"zh-hans",initialFallbackLanguages:["en"],localizedStrings:{"%settings_uiLanguageSelector_fallbackLanguages%":"后备语言"}})},parameters:{docs:{description:{story:"Language selector focused on Asian languages with Chinese (Simplified) as primary."}}}};var A,C,E;d.parameters={...d.parameters,docs:{...(A=d.parameters)==null?void 0:A.docs,source:{originalSource:`{
  render: () => <UiLanguageSelectorWithState knownUiLanguages={mockKnownLanguages} localizedStrings={{
    '%settings_uiLanguageSelector_fallbackLanguages%': 'Fallback languages'
  }} />,
  parameters: {
    docs: {
      description: {
        story: 'A language selector component for changing the UI language.'
      }
    }
  }
}`,...(E=(C=d.parameters)==null?void 0:C.docs)==null?void 0:E.source}}};var F,x,P;p.parameters={...p.parameters,docs:{...(F=p.parameters)==null?void 0:F.docs,source:{originalSource:`{
  render: () => <UiLanguageSelectorWithState knownUiLanguages={mockKnownLanguages} initialPrimaryLanguage="es" initialFallbackLanguages={['en', 'pt']} localizedStrings={{
    '%settings_uiLanguageSelector_fallbackLanguages%': 'Idiomas de respaldo de Interfaz'
  }} />,
  parameters: {
    docs: {
      description: {
        story: 'Language selector with Spanish primary and English/Portuguese fallback languages.'
      }
    }
  }
}`,...(P=(x=p.parameters)==null?void 0:x.docs)==null?void 0:P.source}}};var O,K,q;h.parameters={...h.parameters,docs:{...(O=h.parameters)==null?void 0:O.docs,source:{originalSource:`{
  render: () => <UiLanguageSelectorWithState knownUiLanguages={mockKnownLanguages} initialPrimaryLanguage="es" initialFallbackLanguages={['en']} localizedStrings={{
    '%settings_uiLanguageSelector_fallbackLanguages%': 'Fallback languages'
  }} disabled />,
  parameters: {
    docs: {
      description: {
        story: 'Language selector that shows the current languages but cannot be changed.'
      }
    }
  }
}`,...(q=(K=h.parameters)==null?void 0:K.docs)==null?void 0:q.source}}};var R,G,D;f.parameters={...f.parameters,docs:{...(R=f.parameters)==null?void 0:R.docs,source:{originalSource:`{
  render: () => {
    const limitedLanguages = Object.fromEntries(Object.entries(mockKnownLanguages).slice(0, 4));
    return <UiLanguageSelectorWithState knownUiLanguages={limitedLanguages} localizedStrings={{
      '%settings_uiLanguageSelector_fallbackLanguages%': 'Fallback Languages'
    }} />;
  },
  parameters: {
    docs: {
      description: {
        story: 'Language selector with a limited set of available languages.'
      }
    }
  }
}`,...(D=(G=f.parameters)==null?void 0:G.docs)==null?void 0:D.source}}};var W,V,J;L.parameters={...L.parameters,docs:{...(W=L.parameters)==null?void 0:W.docs,source:{originalSource:`{
  render: () => {
    const asianLanguages = {
      'zh-hans': mockKnownLanguages['zh-hans'],
      'zh-hant': mockKnownLanguages['zh-hant'],
      ja: mockKnownLanguages.ja,
      ko: mockKnownLanguages.ko,
      en: mockKnownLanguages.en
    };
    return <UiLanguageSelectorWithState knownUiLanguages={asianLanguages} initialPrimaryLanguage="zh-hans" initialFallbackLanguages={['en']} localizedStrings={{
      '%settings_uiLanguageSelector_fallbackLanguages%': '后备语言'
    }} />;
  },
  parameters: {
    docs: {
      description: {
        story: 'Language selector focused on Asian languages with Chinese (Simplified) as primary.'
      }
    }
  }
}`,...(J=(V=L.parameters)==null?void 0:V.docs)==null?void 0:J.source}}};const Oe=["Default","WithFallbackLanguages","Disabled","LimitedLanguages","AsianLanguages"];export{L as AsianLanguages,d as Default,h as Disabled,f as LimitedLanguages,p as WithFallbackLanguages,Oe as __namedExportsOrder,Pe as default};
