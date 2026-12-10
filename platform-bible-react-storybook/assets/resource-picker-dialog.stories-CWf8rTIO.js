import{j as t,r as h}from"./iframe-BqVhymvD.js";import{c as $a,d as Xa,e as Ja,D as Qa}from"./dialog-Cc4Tc8qo.js";import{A as Za,b as er}from"./alert-B6CYlCR9.js";import{B as sa}from"./button-CJjE8xuV.js";import{E as tr}from"./empty-state.component-CrGFsnCx.js";import{E as ar,a as rr,b as sr,d as or,e as nr}from"./empty-hJGkcjmA.js";import{c as ir}from"./utils-Dvaozg0g.js";import{T as lr}from"./triangle-alert-VLQxxCyN.js";import{L as cr}from"./label-HgWCoeZa.js";import{T as ur,e as dr,c as Y,f as v}from"./table-PVuQs_-l.js";import{T as hr,a as oa,b as na,c as ia}from"./tooltip-D2AoUjJm.js";import{M as mr}from"./multi-select-combo-box.component-D7O9VPbB.js";import{S as pr}from"./search-bar.component-BYjHhYd4.js";import{I as gr,n as ce}from"./index-Djqx9YCk.js";import{S as wr}from"./spinner.component-71ooUpab.js";import{c as la}from"./createLucideIcon-yGzz0lPT.js";import{X as yr}from"./x-DZjKpXZb.js";import{L as ca}from"./lock-Bs1pw3E-.js";import{C as fr}from"./check-eSoTNqcS.js";import"./preload-helper-Dp1pzeXC.js";import"./z-index-BnRf5LmQ.js";import"./createReactComponent-Df_jlw4U.js";import"./index-D267UgQS.js";import"./index-B9ibTAxE.js";import"./index-ZxI48_mX.js";import"./index-C2V3EPPW.js";import"./index-DyTyIAGl.js";import"./index-BB_oP_II.js";import"./index-C3urX8nI.js";import"./index-CGGfckMq.js";import"./index-Dt3LJWVH.js";import"./index-J0C2fMl-.js";import"./index-CQTiUAgD.js";import"./index-83JzeEEy.js";import"./focus.util-Czxf4w1I.js";import"./use-dismiss-on-window-blur.hook-Z50hPiRE.js";import"./portal-container.context-B763D8TM.js";import"./index-6muXQ6PE.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-1_eQXerM.js";import"./index-BODpQFKG.js";import"./command-DLtW3WAC.js";import"./input-group-B6H0xCGE.js";import"./input-NM2UcMXl.js";import"./IconCheck-DfiPO2ml.js";import"./popover-Zm6PWr-g.js";import"./chevrons-up-down-CTq_lSth.js";import"./star-xGNdYPLb.js";import"./search-eNOgdm85.js";import"./index.es-CMr98bIc.js";import"./index-oeFolKwe.js";import"./index-D_iAePuV.js";import"./loader-circle-h_V0YrRg.js";/**
 * @license lucide-react v1.8.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const br=[["path",{d:"M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057",key:"1uxyv8"}],["path",{d:"M18.796 18.81A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78",key:"99tcn7"}],["path",{d:"m2 2 20 20",key:"1ooewy"}]],Ee=la("cloud-off",br);/**
 * @license lucide-react v1.8.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Nr=[["path",{d:"m13.5 8.5-5 5",key:"1cs55j"}],["path",{d:"m8.5 8.5 5 5",key:"a8mexj"}],["circle",{cx:"11",cy:"11",r:"8",key:"4ej97u"}],["path",{d:"m21 21-4.3-4.3",key:"1qie3q"}]],vr=la("search-x",Nr);function te({message:e,retryLabel:a,onRetry:s,icon:r,role:i="alert",className:l}){return t.jsxs(ar,{className:ir(l),role:i,children:[t.jsxs(rr,{children:[t.jsx(sr,{variant:"icon",children:r??t.jsx(lr,{})}),t.jsx(or,{children:e})]}),s&&t.jsx(nr,{children:t.jsx(sa,{onClick:()=>s(),children:a})})]})}te.__docgenInfo={description:`Icon + message zero state for a region that has nothing to show because something failed or is
unavailable, with an optional retry action.

One implementation for every surface that reports the same condition. The resource panels, the
resource picker, Get Resources, and the Text Collection grid can all be looking at the very same
failed DBL catalog fetch, and a retry button that changes size or emphasis depending on which of
them the user happened to reach it from reads as a different control doing a different thing.

Composes the shadcn \`Empty\` primitive per \`adr-empty-is-zero-state-primitive\` rather than
hand-rolling a container.

The icon is the state's visual signature. Without one, a failure and a "nothing is configured"
prompt render as the same centred text plus a button — two identical screens whose buttons do
opposite things (retry vs. reconfigure).`,methods:[],displayName:"RetryableErrorView",props:{message:{required:!0,tsType:{name:"ReactNode"},description:"Already-localized message saying what went wrong, or why the region has nothing to show."},retryLabel:{required:!1,tsType:{name:"ReactNode"},description:"Already-localized label for the retry button. Required alongside `onRetry`; ignored without it."},onRetry:{required:!1,tsType:{name:"signature",type:"function",raw:"() => void",signature:{arguments:[],return:{name:"void"}}},description:`Re-attempts whatever failed. Omit when nothing the user does here could change the outcome —
the view then renders its message alone rather than an inert button.`},icon:{required:!1,tsType:{name:"ReactNode"},description:"Overrides the default warning glyph so distinct failures stay distinguishable."},role:{required:!1,tsType:{name:"union",raw:"'alert' | 'status'",elements:[{name:"literal",value:"'alert'"},{name:"literal",value:"'status'"}]},description:"ARIA live-region role. Defaults to `alert` for a failure; pass `status` for a state that\nreports a condition rather than an error, such as a capability this installation does not\nhave.",defaultValue:{value:"'alert'",computed:!1}},className:{required:!1,tsType:{name:"string"},description:"Class name applied to the `Empty` container so the caller owns sizing within its surface."}}};function xr(e,a){return a?Array.isArray(a)?a.length===0||a.includes(e.type):e.type===a:!0}const de=new Intl.Collator;function Rr(e,a){return de.compare(e.bestLanguageName,a.bestLanguageName)||gr(e.displayName,a.displayName)||de.compare(e.fullName,a.fullName)}function Sr(e){const a=new Map,s=new Set;return e.forEach(r=>{const i=r.bestLanguageName;a.set(i,(a.get(i)??0)+1),r.installed&&s.add(i)}),Array.from(a.entries()).sort(([r],[i])=>de.compare(r,i)).map(([r,i])=>({label:r,value:r,starred:s.has(r),secondaryLabel:i.toString()}))}function Er(e,a){const s=new Set(a.map(l=>l.value)),r=[],i=[];return e.forEach(l=>(s.has(l)?r:i).push(l)),{offered:r,held:i}}function _r(e,a,s=50){const[r,i]=h.useState(s),l=h.useRef(null);return h.useEffect(()=>{i(s)},[a,s]),h.useEffect(()=>{if(r>=e.length)return;const n=l.current,c=new IntersectionObserver(([b])=>{b.isIntersecting&&i(x=>Math.min(x+s,e.length))},{threshold:0});return n&&c.observe(n),()=>c.disconnect()},[r,e.length,s]),{visibleItems:e.slice(0,r),sentinelRef:l,hasMore:r<e.length}}const d=(e,a)=>e[a]??a;function ua({resource:e}){return t.jsxs(t.Fragment,{children:[t.jsx(v,{className:"tw:max-w-0 tw:truncate tw:border-0 tw:py-1 tw:pe-2 tw:text-start tw:font-normal",children:t.jsx("span",{title:e.displayName,children:e.displayName})}),t.jsx(v,{className:"tw:max-w-0 tw:truncate tw:border-0 tw:py-1 tw:ps-2",children:t.jsx("span",{title:e.fullName,children:e.fullName})}),t.jsx(v,{className:"tw:max-w-0 tw:truncate tw:border-0 tw:py-1 tw:ps-4 tw:text-end tw:text-muted-foreground",children:t.jsx("span",{title:e.bestLanguageName,children:e.bestLanguageName})})]})}function Lr({resource:e,reason:a}){const s=h.useId();return t.jsxs(oa,{children:[t.jsx(na,{asChild:!0,children:t.jsxs(Y,{role:"button","aria-disabled":"true","aria-label":e.displayName,"aria-describedby":s,onKeyDown:r=>{(r.key==="Enter"||r.key===" ")&&r.preventDefault()},className:"tw:cursor-not-allowed tw:border-0 tw:opacity-50 tw:hover:bg-transparent",children:[t.jsxs(v,{className:"tw:border-0 tw:px-1 tw:py-1",children:[t.jsx(ca,{className:"tw:h-3.5 tw:w-3.5","aria-hidden":!0}),t.jsx("span",{id:s,className:"tw:sr-only",children:a})]}),t.jsx(ua,{resource:e})]})}),t.jsx(ia,{className:"tw:max-w-xs",children:a})]})}function B({label:e,caption:a,resources:s,onSelect:r,onRemove:i,getRemoveLabel:l,indicator:n,indicatorLabel:c,getDisabledReason:b}){const x=h.useId();if(s.length===0)return;const u=n==="lock"?ca:fr;return t.jsxs(t.Fragment,{children:[t.jsx(Y,{className:"tw:border-0 tw:hover:bg-transparent",children:t.jsx(v,{colSpan:4,className:"tw:border-0 tw:pt-4 tw:pb-0",children:t.jsx(cr,{className:"tw:text-xs tw:tracking-wider tw:text-muted-foreground tw:uppercase",children:e})})}),a&&t.jsx(Y,{className:"tw:border-0 tw:hover:bg-transparent",children:t.jsx(v,{id:x,colSpan:4,className:"tw:border-0 tw:pt-0 tw:pb-1 tw:text-xs tw:whitespace-normal tw:text-muted-foreground",children:a})}),s.map(p=>{const T=b==null?void 0:b(p);return T?t.jsx(Lr,{resource:p,reason:T},p.dblEntryUid):t.jsxs(Y,{className:r?"tw:cursor-pointer tw:border-0":"tw:cursor-default tw:border-0 tw:hover:bg-transparent",role:r?"button":void 0,"aria-label":r?p.displayName:void 0,"aria-describedby":r&&a?x:void 0,onClick:r?()=>r(p):void 0,onMouseDown:r?void 0:w=>w.preventDefault(),onKeyDown:r?w=>{(w.key==="Enter"||w.key===" ")&&(w.preventDefault(),r(p))}:void 0,children:[t.jsx(v,{className:"tw:border-0 tw:px-1 tw:py-1",children:i?t.jsxs(oa,{children:[t.jsx(na,{asChild:!0,children:t.jsx(sa,{variant:"ghost",size:"icon-xs",className:"tw:size-5","aria-label":(l==null?void 0:l(p))??p.displayName,"aria-describedby":a?x:void 0,onClick:()=>i(p),children:t.jsx(yr,{className:"tw:h-3.5 tw:w-3.5","aria-hidden":!0})})}),t.jsx(ia,{children:(l==null?void 0:l(p))??p.displayName})]}):n&&t.jsxs(t.Fragment,{children:[t.jsx(u,{className:"tw:h-3.5 tw:w-3.5","aria-hidden":!0}),t.jsx("span",{className:"tw:sr-only",children:c??e})]})}),t.jsx(ua,{resource:p})]},p.dblEntryUid)})]})}function Tr(e){return e.isResourcesLoading?"loading":e.hasNoResults?e.canClearFiltersHelp?"filteredEmpty":e.hasResourcesError?"error":e.areDownloadsUnavailable?"downloadsUnavailable":"empty":"list"}function kr(e,a){if(!a)return!0;const s=a.toLowerCase();return e.displayName.toLowerCase().includes(s)||e.fullName.toLowerCase().includes(s)||e.bestLanguageName.toLowerCase().includes(s)}function da({allResources:e,isResourcesLoading:a,hasResourcesError:s,onRetryResources:r,areDownloadsUnavailable:i,resourceType:l,selectedResourceIds:n,teamResourceIds:c,notice:b,allowSelectingInstalled:x=!0,localizedStrings:u,allowDeselect:p,getDisabledReason:T,onSelect:w,onRemove:pe,searchInputRef:pa}){const[k,ge]=h.useState(""),[we,ye]=h.useState([]),ga=h.useRef(null),A=pa??ga,wa=h.useCallback(()=>{var o;ge(""),ye([]),(o=A.current)==null||o.focus()},[A]),y=h.useMemo(()=>e.filter(o=>xr(o,l)).sort(Rr),[e,l]),j=h.useMemo(()=>Sr(y),[y]),{offered:g,held:fe}=h.useMemo(()=>Er(we,j),[we,j]),ya=h.useCallback(o=>ye([...fe,...o]),[fe]),R=h.useMemo(()=>y.filter(o=>kr(o,k)).filter(o=>g.length===0||g.includes(o.bestLanguageName)),[y,k,g]),E=h.useMemo(()=>R.filter(o=>n==null?void 0:n.includes(o.dblEntryUid)),[R,n]),be=c!==void 0,fa=h.useMemo(()=>E.filter(o=>c==null?void 0:c.includes(o.dblEntryUid)),[E,c]),ba=h.useMemo(()=>E.filter(o=>!(c!=null&&c.includes(o.dblEntryUid))),[E,c]),Ne=h.useMemo(()=>R.filter(o=>o.installed&&!(n!=null&&n.includes(o.dblEntryUid))),[R,n]),ve=h.useMemo(()=>R.filter(o=>!o.installed&&!(n!=null&&n.includes(o.dblEntryUid))),[R,n]),Na=JSON.stringify([k,g,l]),{visibleItems:va,sentinelRef:xa,hasMore:Ra}=_r(ve,Na),Sa=E.length===0&&Ne.length===0&&ve.length===0,Ea=d(u,"%resourcePicker_title%"),xe=be&&!!pe&&y.some(o=>(n==null?void 0:n.includes(o.dblEntryUid))&&!(c!=null&&c.includes(o.dblEntryUid))),_a=d(u,xe?"%resourcePicker_description_withRemove%":"%resourcePicker_description%"),La=d(u,"%resourcePicker_search_placeholder%"),ne=d(u,"%resourcePicker_language_filter_any%"),Ta=d(u,"%resourcePicker_language_filter_search_placeholder%"),ka=d(u,"%resourcePicker_language_filter_no_results%"),Aa=d(u,"%resourcePicker_section_already_selected%"),ja=d(u,"%resourcePicker_section_team%"),Da=d(u,"%resourcePicker_section_team_caption%"),Ba=d(u,"%resourcePicker_teamLock%"),Ia=d(u,"%resourcePicker_section_user%"),Pa=d(u,"%resourcePicker_section_user_caption%"),Ca=d(u,"%resourcePicker_removeFromList%"),Ua=o=>ce(Ca,{resourceName:o.displayName}),Oa=d(u,"%resourcePicker_section_installed%"),Ga=d(u,"%resourcePicker_section_available_to_download%"),Ma=d(u,"%resourcePicker_no_results%"),qa=d(u,"%resourcePicker_load_error%"),Fa=d(u,"%resourcePicker_retry%"),za=d(u,"%resourcePicker_no_results_filtered%"),Ha=d(u,"%resourcePicker_clear_filters%"),Wa=d(u,"%resourcePicker_downloads_unavailable%"),Va=d(u,"%resourcePicker_showing_count%"),ie=g.length>0&&y.some(o=>!g.includes(o.bestLanguageName)),Re=k.length>0||ie,Ka=h.useMemo(()=>{var o;return ie?g.length===1?((o=j.find(D=>D.value===g[0]))==null?void 0:o.label)??g[0]:ce(d(u,"%resourcePicker_language_filter_multipleSelected%"),{selectCount:g.length}):ne},[ie,g,j,ne,u]),Ya=Re&&y.length>0,_=!!a||!!s||y.length===0,Se=h.useRef(_);h.useEffect(()=>{const o=Se.current&&!_;if(Se.current=_,!o)return;const D=A.current;if(!D||D.disabled)return;const{activeElement:le}=document;(!le||le===document.body||le.getAttribute("data-slot")==="dialog-content")&&D.focus()},[_,A]);const N=Tr({isResourcesLoading:!!a,hasResourcesError:!!s,hasNoResults:Sa,canClearFiltersHelp:Ya,areDownloadsUnavailable:!!i});return t.jsxs(t.Fragment,{children:[t.jsxs($a,{className:"tw:px-4 tw:pt-4",children:[t.jsx(Xa,{children:Ea}),t.jsx(Ja,{className:"tw:sr-only",children:_a})]}),t.jsxs("div",{className:"tw:flex tw:gap-2 tw:p-4",children:[t.jsx(pr,{ref:A,value:k,onSearch:ge,placeholder:La,isFullWidth:!0,isDisabled:_}),t.jsx(mr,{entries:j,selected:g,onChange:ya,customSelectedText:Ka,placeholder:ne,searchPlaceholder:Ta,commandEmptyMessage:ka,variant:"outline",isDisabled:_,sortSelected:!0,showScrollCue:!0})]}),t.jsx("div",{role:"status",children:b&&t.jsx(Za,{role:void 0,className:"tw:mx-4 tw:mb-2 tw:w-auto tw:bg-muted tw:text-muted-foreground",children:t.jsx(er,{children:b})})}),Re&&(N==="list"||N==="filteredEmpty")&&t.jsx("p",{className:"tw:px-4 tw:pb-1 tw:text-end tw:text-xs tw:text-muted-foreground",children:ce(Va,{filtered:R.length,total:y.length})}),t.jsxs("div",{className:"tw:min-h-0 tw:flex-1 tw:overflow-x-hidden tw:overflow-y-auto tw:px-4 tw:pb-4",children:[N==="loading"&&t.jsx("p",{className:"tw:py-8 tw:text-center",children:t.jsx(wr,{})}),N==="error"&&t.jsx(te,{icon:t.jsx(Ee,{}),message:qa,retryLabel:Fa,onRetry:r}),N==="filteredEmpty"&&t.jsx(te,{role:"status",icon:t.jsx(vr,{}),message:za,retryLabel:Ha,onRetry:wa}),N==="downloadsUnavailable"&&t.jsx(te,{role:"status",icon:t.jsx(Ee,{}),message:Wa}),N==="empty"&&t.jsx(tr,{className:"tw:py-8 tw:text-center",message:Ma}),N==="list"&&t.jsx(hr,{children:t.jsxs(ur,{className:"tw:table-fixed",children:[t.jsxs("colgroup",{children:[t.jsx("col",{className:"tw:w-7"}),t.jsx("col",{className:"tw:w-1/4"}),t.jsx("col",{}),t.jsx("col",{className:"tw:w-1/6"})]}),t.jsxs(dr,{children:[be?t.jsxs(t.Fragment,{children:[t.jsx(B,{label:ja,caption:Da,resources:fa,indicator:"lock",indicatorLabel:Ba}),t.jsx(B,{label:Ia,caption:xe?Pa:void 0,resources:ba,onRemove:pe,getRemoveLabel:Ua,indicator:"check"})]}):t.jsx(B,{label:Aa,resources:E,onSelect:p?w:void 0,indicator:"check"}),t.jsx(B,{label:Oa,resources:Ne,onSelect:x?w:void 0,getDisabledReason:T}),t.jsx(B,{label:Ga,resources:va,onSelect:w,getDisabledReason:T}),Ra&&t.jsx(Y,{className:"tw:border-0",children:t.jsx(v,{colSpan:4,className:"tw:border-0 tw:p-0",children:t.jsx("div",{ref:xa,"aria-hidden":!0})})})]})]})})]})]})}da.__docgenInfo={description:"Presentational dialog content for picking a DBL resource. Renders three sections — Already\nSelected, Installed, and Available to Download — derived from `allResources` and\n`selectedResourceIds`, each ordered by language, then short name, then full name. Supports text\nsearch and language filtering.\n\nDoes not include an outer `Dialog` or `DialogContent` wrapper; the host (paranext-core dialog\ninfrastructure or a Storybook decorator) is responsible for providing that context.\n\nObtain localized strings by passing {@link RESOURCE_PICKER_DIALOG_STRING_KEYS} to\n`useLocalizedStrings` and forwarding the result as `localizedStrings`.\n\n@param props See {@link ResourcePickerDialogProps}",methods:[],displayName:"ResourcePickerDialog",props:{allResources:{required:!0,tsType:{name:"Array",elements:[{name:"DblResourceData"}],raw:"DblResourceData[]"},description:"Full list of DBL resources fetched by the caller via PAPI"},isResourcesLoading:{required:!1,tsType:{name:"boolean"},description:"Whether the `allResources` is still loading"},hasResourcesError:{required:!1,tsType:{name:"boolean"},description:'Whether loading `allResources` failed. Distinct from an empty `allResources`: without it the\ndialog can only report "no results", which reads as a truthful empty catalog and leaves the\nuser nothing to act on.'},onRetryResources:{required:!1,tsType:{name:"signature",type:"function",raw:"() => void",signature:{arguments:[],return:{name:"void"}}},description:`Re-runs the caller's resource fetch. Omit when the caller has no way to re-drive it; the error
state then renders its message without a retry rather than an inert button.`},areDownloadsUnavailable:{required:!1,tsType:{name:"boolean"},description:`Whether this installation cannot download resources at all, so the list is empty for a reason
that has nothing to do with the user's filters and that no retry can change.

Distinct from \`hasResourcesError\`: that state offers a retry because trying again might work.
This one deliberately offers none, and says why the list is empty instead of leaving the user
to infer it from "no results".`},resourceType:{required:!1,tsType:{name:"union",raw:"ResourceType | ResourceType[]",elements:[{name:"ResourceType"},{name:"Array",elements:[{name:"ResourceType"}],raw:"ResourceType[]"}]},description:`If provided, only resources of this type (or any of the listed types) are shown. Omitting it
shows everything, and so does an empty array — that is what a multi-select with nothing chosen
hands over, and {@link matchesResourceType} treats the two the same. There is no value that
means "show nothing".`},notice:{required:!1,tsType:{name:"string"},description:`Already-localized sentence shown above the resource list explaining why the list is INCOMPLETE
but still usable — for example that the online catalog could not be reached, so only the
resources already on this computer are listed. Omit when the list is complete.

Distinct from \`hasResourcesError\`, which is for having nothing to show at all: a notice keeps
the user working against a partial list, where the error state replaces it.`},allowSelectingInstalled:{required:!1,tsType:{name:"boolean"},description:`When false, rows in the "Installed" section are shown but cannot be picked. Use it when the
caller can act on a resource that still needs installing but has nothing to do with one that is
already on disk, so an installed row would accept a click and then silently do nothing.
Defaults to true.`,defaultValue:{value:"true",computed:!1}},selectedResourceIds:{required:!1,tsType:{name:"Array",elements:[{name:"string"}],raw:"string[]"},description:"IDs of resources already selected in the calling panel"},teamResourceIds:{required:!1,tsType:{name:"Array",elements:[{name:"string"}],raw:"string[]"},description:'IDs among `selectedResourceIds` that belong to the team: the resources a project administrator\nshared, which the user cannot deselect. An ID that is not also in `selectedResourceIds` is\nignored.\n\nWhen provided, the selected rows are listed in two sections instead of one "Included" section:\n"Team resources", each marked with a lock and never selectable, and "User resources", which\n`onRemove` gives a remove button. When omitted, every selected row is listed under "Included".\nIDs are compared exactly, as `selectedResourceIds` are.'},localizedStrings:{required:!0,tsType:{name:"signature",type:"object",raw:`{
  [key in (typeof RESOURCE_PICKER_DIALOG_STRING_KEYS)[number]]?: string;
}`,signature:{properties:[{key:{name:"unknown[number]",raw:"(typeof RESOURCE_PICKER_DIALOG_STRING_KEYS)[number]",required:!1},value:{name:"string"}}]}},description:"Localized strings — use RESOURCE_PICKER_DIALOG_STRING_KEYS with useLocalizedStrings"},allowDeselect:{required:!1,tsType:{name:"boolean"},description:'When true, clicking an "Already Selected" row calls `onSelect` just like any other row, letting\nthe caller treat it as a deselect. Defaults to false (Already Selected rows stay\nnon-interactive, showing only a checkmark) to preserve existing consumers\' behavior.\n\nApplies only to the single "Included" section, so it has no effect when `teamResourceIds` is\nprovided; use `onRemove` there.'},getDisabledReason:{required:!1,tsType:{name:"signature",type:"function",raw:"(resource: DblResourceData) => string | undefined",signature:{arguments:[{type:{name:"DblResourceData"},name:"resource"}],return:{name:"union",raw:"string | undefined",elements:[{name:"string"},{name:"undefined"}]}}},description:`Returns why a resource cannot be picked, or \`undefined\` when it can. Applies to the "Installed"
and "Available to Download" rows only, so a resource that is already selected can still be
deselected.

A row with a reason is shown dimmed with a lock icon and is not selectable. The reason appears
in a tooltip on hover and keyboard focus, and is the row's description for screen readers.`},onSelect:{required:!0,tsType:{name:"signature",type:"function",raw:"(resource: DblResourceData) => void",signature:{arguments:[{type:{name:"DblResourceData"},name:"resource"}],return:{name:"void"}}},description:"Called when the user clicks a resource row to select it"},onRemove:{required:!1,tsType:{name:"signature",type:"function",raw:"(resource: DblResourceData) => void",signature:{arguments:[{type:{name:"DblResourceData"},name:"resource"}],return:{name:"void"}}},description:'Called when the user presses the remove button on a row under "User resources". Those rows get\nthe button only when this is provided and `teamResourceIds` is too; the rest of the row is\nnever clickable, so a click meant to select a resource cannot remove it.'},searchInputRef:{required:!1,tsType:{name:"RefObject",elements:[{name:"union",raw:"HTMLInputElement | null",elements:[{name:"HTMLInputElement"},{name:"null"}]}],raw:"RefObject<HTMLInputElement | null>"},description:`Ref to the search input, for a host that decides where focus lands when the dialog opens.

Without it a host can only order its JSX and hope: the picker disables its search box whenever
there is nothing to filter, so "render the close button last so focus lands on search" silently
lands on whatever is tabbable instead — the Retry button, or the close button itself. A host
holding this ref can state the intent directly and stay correct when the box is disabled.`}}};const Ar=[{dblEntryUid:"selected-1",displayName:"NIV",fullName:"New International Version",bestLanguageName:"English",type:"ScriptureResource",size:12e6,installed:!0,updateAvailable:!1,projectId:"prj-niv"},{dblEntryUid:"selected-2",displayName:"RVR60",fullName:"Reina Valera 1960",bestLanguageName:"Spanish",type:"ScriptureResource",size:98e5,installed:!0,updateAvailable:!1,projectId:"prj-rvr"},{dblEntryUid:"installed-1",displayName:"ESV",fullName:"English Standard Version",bestLanguageName:"English",type:"ScriptureResource",size:115e5,installed:!0,updateAvailable:!1,projectId:"prj-esv"},{dblEntryUid:"installed-2",displayName:"KJV",fullName:"King James Version",bestLanguageName:"English",type:"ScriptureResource",size:82e5,installed:!0,updateAvailable:!0,projectId:"prj-kjv"},{dblEntryUid:"installed-3",displayName:"UBS-SLR",fullName:"UBS Source Language Resource",bestLanguageName:"Greek",type:"SourceLanguageResource",size:25e6,installed:!0,updateAvailable:!1,projectId:"prj-ubsslr"},{dblEntryUid:"download-1",displayName:"NLT",fullName:"New Living Translation",bestLanguageName:"English",type:"ScriptureResource",size:102e5,installed:!1,updateAvailable:!1,projectId:"prj-nlt"},{dblEntryUid:"download-2",displayName:"UBS HB",fullName:"UBS Handbook",bestLanguageName:"English",type:"XmlResource",size:54e5,installed:!1,updateAvailable:!1,projectId:"prj-ubshb"},{dblEntryUid:"download-3",displayName:"SIL TNN",fullName:"SIL Translation Notes and Drafts",bestLanguageName:"English",type:"XmlResource",size:32e5,installed:!1,updateAvailable:!1,projectId:"prj-siltnn"},{dblEntryUid:"download-4",displayName:"BHS",fullName:"Biblia Hebraica Stuttgartensia",bestLanguageName:"Hebrew",type:"SourceLanguageResource",size:187e5,installed:!1,updateAvailable:!1,projectId:"prj-bhs"}],jr=["selected-1","selected-2"],_e=["English","Spanish","French","Arabic","Hindi","Portuguese","Swahili","Mandarin","Russian","German"],re=["ScriptureResource","SourceLanguageResource","XmlResource"];function Dr(e){return Array.from({length:e},(a,s)=>({dblEntryUid:`gen-${s}`,displayName:`RES-${s.toString().padStart(4,"0")}`,fullName:`Generated Resource ${s}`,bestLanguageName:_e[s%_e.length],type:re[s%re.length],size:5e6+s*1e3,installed:!1,updateAvailable:!1,projectId:`prj-gen-${s}`}))}const Br=Dr(2500),ue=["Afrikaans","Akan","Albanian","Amharic","Arabic","Armenian","Assamese","Aymara","Azerbaijani","Balinese","Bambara","Basque","Belarusian","Bemba","Bengali","Bikol","Bosnian","Bulgarian","Burmese","Cebuano","Chichewa","Chin, Hakha","Chuvash","Coptic","Croatian","Czech","Danish","Dinka","Dutch","Dzongkha","Efik","English","Estonian","Ewe","Faroese","Fijian","Finnish","French","Fulfulde","Ga","Ge'ez","Georgian","German","Gikuyu","Greek","Guarani","Gujarati","Haitian Creole","Hausa","Hebrew","Hiligaynon","Hindi","Hmong","Hungarian","Icelandic","Igbo","Ilocano","Indonesian","Inuktitut","Italian","Japanese","Javanese","Kannada","Kanuri","Kazakh","Khmer","Kinyarwanda","Kirundi","Konkani","Korean","Kurdish","Kyrgyz","Lao","Latvian","Lingala","Lithuanian","Luganda","Luo","Macedonian","Malagasy","Malay","Malayalam","Maltese","Mandarin","Maori","Marathi","Mongolian","Nahuatl","Nepali","Norwegian","Odia","Oromo","Pashto","Persian","Polish","Portuguese","Punjabi","Quechua","Romanian","Russian","Samoan","Sango","Serbian","Sesotho","Shona","Sindhi","Sinhala","Slovak","Slovenian","Somali","Spanish","Swahili","Swedish","Syriac","Tagalog","Tajik","Tamil","Telugu","Thai","Tigrinya","Tongan","Tsonga","Turkish","Ugaritic","Ukrainian","Urdu","Uzbek","Vietnamese","Wolof","Xhosa","Yoruba","Zulu"],he=["Amharic","Nepali","Portuguese","Quechua","Swahili","Tagalog"],Ir=["Coptic","Ge'ez","Syriac","Ugaritic"];function Pr(){const e=[];for(let s=0;s<ue.length;s++){const r=ue[s*37%ue.length],i=Ir.includes(r),l=he.includes(r),n=1+s%3;for(let c=0;c<n;c++)e.push({dblEntryUid:`many-${s}-${c}`,displayName:`${r.slice(0,3).toUpperCase()}${s}-${c+1}`,fullName:`${r} Resource ${c+1}`,bestLanguageName:r,type:i?"XmlResource":re[(s+c)%re.length],size:4e6+s*1e4+c*1e3,installed:l&&c===0,updateAvailable:!1,projectId:`prj-many-${s}-${c}`})}return e}const ae=Pr(),{expect:m,userEvent:f,waitFor:$,within:L}=__STORYBOOK_MODULE_TEST__,me={"%resourcePicker_title%":"Resource picker","%resourcePicker_description%":"Choose a resource to add. Picking one downloads it if it isn't already installed.","%resourcePicker_description_withRemove%":"Choose a resource to add, or remove one of your own from your list. Adding one downloads it if it isn't already installed.","%resourcePicker_section_already_selected%":"Included","%resourcePicker_section_team%":"Team resources","%resourcePicker_section_team_caption%":"Only a project administrator can remove these.","%resourcePicker_section_user%":"User resources","%resourcePicker_section_user_caption%":"Removing one takes it off your list on every tab. It stays installed.","%resourcePicker_teamLock%":"Shared by your team","%resourcePicker_removeFromList%":"Remove {resourceName} from your list","%resourcePicker_section_installed%":"Installed","%resourcePicker_section_available_to_download%":"Available to download","%resourcePicker_no_results%":"No results found","%resourcePicker_search_placeholder%":"Search resources…","%resourcePicker_language_filter_any%":"Any language","%resourcePicker_language_filter_search_placeholder%":"Search languages…","%resourcePicker_language_filter_no_results%":"No languages found","%resourcePicker_language_filter_multipleSelected%":"{selectCount} languages","%resourcePicker_showing_count%":"Showing {filtered} of {total} resources","%resourcePicker_load_error%":"Couldn't load the list of available resources.","%resourcePicker_retry%":"Try again","%resourcePicker_no_results_filtered%":"No resources match the current filters.","%resourcePicker_clear_filters%":"Clear filters","%resourcePicker_downloads_unavailable%":"Resource downloads aren't available on this installation."},Cs={title:"Advanced/ResourcePickerDialog",component:da,tags:["autodocs","test"],decorators:[e=>t.jsx(Qa,{open:!0,modal:!1,children:t.jsx("div",{className:"tw:flex tw:h-[600px] tw:w-[560px] tw:flex-col tw:rounded-lg tw:border tw:bg-background tw:shadow-xl",children:t.jsx(e,{})})})],args:{allResources:Ar,selectedResourceIds:jr,localizedStrings:me,onSelect:e=>console.log("Selected:",e)}};function se(e){const a=e.querySelector('[data-slot="command-list"]');if(!a)throw new Error("The language filter list did not render");return a}function ha(e){return[...se(e).querySelectorAll('[role="option"]')].map(a=>(a.textContent??"").replace(/\d+$/,"").trim())}const X={play:async({canvasElement:e,step:a})=>{const s=L(e.ownerDocument.body);await a("Open the language filter",async()=>{await f.click(s.getByRole("combobox"))}),await a("A list that fits draws no below-the-fold cue",async()=>{const r=se(e.ownerDocument);await m(r.scrollHeight).toBeLessThanOrEqual(r.clientHeight),await m(e.ownerDocument.querySelector('[data-slot="command-list-scroll-cue"]')).toBeNull()}),await a("Leave the dialog as the reference example",async()=>{await f.keyboard("{Escape}"),await $(()=>m(e.ownerDocument.querySelector('[data-slot="command-list"]')).toBeNull())})}},J={args:{resourceType:"ScriptureResource"}},Q={args:{allResources:[]}},I={args:{allResources:[],hasResourcesError:!0,onRetryResources:()=>console.log("Retry requested")}},P={play:async({canvasElement:e})=>{const a=L(e),s=await a.findByPlaceholderText(me["%resourcePicker_search_placeholder%"]??"");await f.type(s,"zzznomatch"),await m(await a.findByText(me["%resourcePicker_no_results_filtered%"]??"")).toBeInTheDocument()}},Z={args:{selectedResourceIds:[]}},ee={name:"Large Resource List (2500 entries)",args:{allResources:Br,selectedResourceIds:[]}},C={args:{notice:"Can't reach the Digital Bible Library right now, so only resources already on this computer are shown."}},U={args:{hasResourcesError:!0,notice:"Can't reach the Digital Bible Library right now, so only resources already on this computer are shown."}},O={args:{allowSelectingInstalled:!1,notice:"No project is selected, so a resource you choose here will be downloaded to this computer but not added to a text collection."}},ma="An Extremely Long Resource Full Name That Keeps Going Well Past Any Reasonable Dialog Width",S={dblEntryUid:"long-1",displayName:"aVeryLongShortNameThatRefusesToWrapAnywhere",fullName:ma,bestLanguageName:"A Language With An Unreasonably Long Display Name",type:"ScriptureResource",size:1,installed:!1,updateAvailable:!1,projectId:"long-proj"},oe=async e=>{const r=(await L(e).findByText(ma)).closest(".tw\\:overflow-y-auto");if(!r)throw new Error("resource list scroll container not found");m(r.clientWidth).toBeGreaterThan(0),m(r.scrollWidth).toBeLessThanOrEqual(r.clientWidth)},G={args:{allResources:[S],selectedResourceIds:[]},play:async({canvasElement:e})=>oe(e)},M={decorators:[e=>t.jsx("div",{className:"tw:flex tw:min-h-0 tw:w-[320px] tw:flex-col",children:t.jsx(e,{})})],args:{allResources:[S],selectedResourceIds:[]},play:async({canvasElement:e})=>oe(e)},q={args:{teamResourceIds:["selected-1"],onRemove:e=>console.log("Removed:",e)},play:async({canvasElement:e})=>{const a=L(e);await m(await a.findByText("Team resources")).toBeVisible(),await m(a.getByRole("button",{name:/RVR60/})).toBeVisible(),await m(a.queryByRole("button",{name:/NIV/})).toBeNull();const s=a.getByRole("button",{name:/RVR60/}),r=s.closest("tr");if(!r)throw new Error("RVR60 row not found");r.focus(),await f.keyboard("{ArrowRight}"),await $(()=>m(s).toHaveFocus())}},F={args:{teamResourceIds:["selected-1"]}},z={decorators:[e=>t.jsx("div",{className:"tw:flex tw:min-h-0 tw:w-[320px] tw:flex-col",children:t.jsx(e,{})})],args:{allResources:[S],selectedResourceIds:[S.dblEntryUid],teamResourceIds:[S.dblEntryUid]},play:async({canvasElement:e})=>oe(e)},H={decorators:[e=>t.jsx("div",{className:"tw:flex tw:min-h-0 tw:w-[320px] tw:flex-col",children:t.jsx(e,{})})],args:{allResources:[S],selectedResourceIds:[S.dblEntryUid],teamResourceIds:[],onRemove:e=>console.log("Removed:",e)},play:async({canvasElement:e})=>oe(e)},W={name:"Many Languages (~130)",args:{allResources:ae,selectedResourceIds:[]},play:async({canvasElement:e,step:a})=>{const s=L(e.ownerDocument.body);await a("Open the language filter",async()=>{await f.click(s.getByRole("combobox"))}),await a("The search box is localized, not built from an English template",async()=>{await m(await s.findByPlaceholderText("Search languages…")).toBeInTheDocument()}),await a("Languages with installed resources come first, alphabetically",async()=>{const r=ha(e.ownerDocument).slice(0,he.length);await m(r).toEqual([...he].sort((i,l)=>i.localeCompare(l)))}),await a("The list overflows and scrolls rather than showing everything",async()=>{const r=se(e.ownerDocument);await m(r.scrollHeight).toBeGreaterThan(r.clientHeight)}),await a("A below-the-fold cue marks the list as continuing past the fold",async()=>{await $(async()=>{await m(e.ownerDocument.querySelector('[data-slot="command-list-scroll-cue"]')).not.toBeNull()})}),await a("Scrolling to the end retires the cue",async()=>{const r=se(e.ownerDocument);r.scrollTop=r.scrollHeight,await $(async()=>{await m(e.ownerDocument.querySelector('[data-slot="command-list-scroll-cue"]')).toBeNull()}),r.scrollTop=0}),await a("Filtering to a short list retires the cue and re-measures",async()=>{const r=await s.findByPlaceholderText("Search languages…");await f.type(r,"Amhar"),await $(async()=>{await m(e.ownerDocument.querySelector('[data-slot="command-list-scroll-cue"]')).toBeNull()})}),await a("A query matching no language shows the localized empty message",async()=>{const r=await s.findByPlaceholderText("Search languages…");await f.clear(r),await f.type(r,"zzzznotalanguage"),await m(await s.findByText("No languages found")).toBeInTheDocument()})}},V={name:"Many Languages, Scripture only",args:{allResources:ae,selectedResourceIds:[],resourceType:"ScriptureResource"},play:async({canvasElement:e,step:a})=>{const s=L(e.ownerDocument.body);await a("Open the language filter",async()=>{await f.click(s.getByRole("combobox"))}),await a("The offered languages are exactly those with a Scripture resource",async()=>{const r=new Set(ha(e.ownerDocument)),i=new Set(ae.filter(n=>n.type==="ScriptureResource").map(n=>n.bestLanguageName)),l=[...new Set(ae.map(n=>n.bestLanguageName))].filter(n=>!i.has(n));await m(l.length).toBeGreaterThan(0),await m(l.filter(n=>r.has(n))).toEqual([]),await m([...r].sort()).toEqual([...i].sort())})}},K={args:{getDisabledReason:e=>e.displayName==="ESV"||e.displayName==="NLT"?"Not available for this translation":void 0}};var Le,Te,ke;X.parameters={...X.parameters,docs:{...(Le=X.parameters)==null?void 0:Le.docs,source:{originalSource:`{
  play: async ({
    canvasElement,
    step
  }) => {
    const body = within(canvasElement.ownerDocument.body);
    await step('Open the language filter', async () => {
      await userEvent.click(body.getByRole('combobox'));
    });
    await step('A list that fits draws no below-the-fold cue', async () => {
      // Negative control for the cue asserted in the Many Languages story: with four languages the
      // list does not overflow, so the fade must be absent.
      const list = getLanguageList(canvasElement.ownerDocument);
      await expect(list.scrollHeight).toBeLessThanOrEqual(list.clientHeight);
      await expect(canvasElement.ownerDocument.querySelector('[data-slot="command-list-scroll-cue"]')).toBeNull();
    });
    await step('Leave the dialog as the reference example', async () => {
      // This is the story consumers copy args from, so it should not be left with a dropdown over
      // the sections it exists to show.
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(canvasElement.ownerDocument.querySelector('[data-slot="command-list"]')).toBeNull());
    });
  }
}`,...(ke=(Te=X.parameters)==null?void 0:Te.docs)==null?void 0:ke.source}}};var Ae,je,De;J.parameters={...J.parameters,docs:{...(Ae=J.parameters)==null?void 0:Ae.docs,source:{originalSource:`{
  args: {
    resourceType: 'ScriptureResource'
  }
}`,...(De=(je=J.parameters)==null?void 0:je.docs)==null?void 0:De.source}}};var Be,Ie,Pe;Q.parameters={...Q.parameters,docs:{...(Be=Q.parameters)==null?void 0:Be.docs,source:{originalSource:`{
  args: {
    allResources: []
  }
}`,...(Pe=(Ie=Q.parameters)==null?void 0:Ie.docs)==null?void 0:Pe.source}}};var Ce,Ue,Oe,Ge,Me;I.parameters={...I.parameters,docs:{...(Ce=I.parameters)==null?void 0:Ce.docs,source:{originalSource:`{
  args: {
    allResources: [],
    hasResourcesError: true,
    onRetryResources: () => console.log('Retry requested')
  }
}`,...(Oe=(Ue=I.parameters)==null?void 0:Ue.docs)==null?void 0:Oe.source},description:{story:`The catalog fetch failed. Distinguishable from {@link NoResults} — which reports a genuinely empty
catalog — and paired with the retry that can actually re-drive the fetch.`,...(Me=(Ge=I.parameters)==null?void 0:Ge.docs)==null?void 0:Me.description}}};var qe,Fe,ze,He,We;P.parameters={...P.parameters,docs:{...(qe=P.parameters)==null?void 0:qe.docs,source:{originalSource:`{
  play: async ({
    canvasElement
  }) => {
    const canvas = within(canvasElement);
    const searchInput = await canvas.findByPlaceholderText(STRINGS['%resourcePicker_search_placeholder%'] ?? '');
    await userEvent.type(searchInput, 'zzznomatch');
    await expect(await canvas.findByText(STRINGS['%resourcePicker_no_results_filtered%'] ?? '')).toBeInTheDocument();
  }
}`,...(ze=(Fe=P.parameters)==null?void 0:Fe.docs)==null?void 0:ze.source},description:{story:"The filtered-empty state: it blames the filter rather than the catalog, and offers a one-click\nway back to the full list. Driven by the component's own filter state, so the `play` function\ntypes a non-matching term rather than presetting a prop.",...(We=(He=P.parameters)==null?void 0:He.docs)==null?void 0:We.description}}};var Ve,Ke,Ye;Z.parameters={...Z.parameters,docs:{...(Ve=Z.parameters)==null?void 0:Ve.docs,source:{originalSource:`{
  args: {
    selectedResourceIds: []
  }
}`,...(Ye=(Ke=Z.parameters)==null?void 0:Ke.docs)==null?void 0:Ye.source}}};var $e,Xe,Je;ee.parameters={...ee.parameters,docs:{...($e=ee.parameters)==null?void 0:$e.docs,source:{originalSource:`{
  name: 'Large Resource List (2500 entries)',
  args: {
    allResources: LARGE_SAMPLE_RESOURCES,
    selectedResourceIds: []
  }
}`,...(Je=(Xe=ee.parameters)==null?void 0:Xe.docs)==null?void 0:Je.source}}};var Qe,Ze,et,tt,at;C.parameters={...C.parameters,docs:{...(Qe=C.parameters)==null?void 0:Qe.docs,source:{originalSource:`{
  args: {
    notice: "Can't reach the Digital Bible Library right now, so only resources already on this computer are shown."
  }
}`,...(et=(Ze=C.parameters)==null?void 0:Ze.docs)==null?void 0:et.source},description:{story:"`notice` explains why the list may be short — an unreachable online catalog, or something the\ncalling panel knows. The text arrives already localized; the dialog only renders it.",...(at=(tt=C.parameters)==null?void 0:tt.docs)==null?void 0:at.description}}};var rt,st,ot,nt,it;U.parameters={...U.parameters,docs:{...(rt=U.parameters)==null?void 0:rt.docs,source:{originalSource:`{
  args: {
    hasResourcesError: true,
    notice: "Can't reach the Digital Bible Library right now, so only resources already on this computer are shown."
  }
}`,...(ot=(st=U.parameters)==null?void 0:st.docs)==null?void 0:ot.source},description:{story:`A partial failure keeps the list and explains itself in the notice. The error state is reserved
for having nothing to show at all, so it must not replace rows that did load.`,...(it=(nt=U.parameters)==null?void 0:nt.docs)==null?void 0:it.description}}};var lt,ct,ut,dt,ht;O.parameters={...O.parameters,docs:{...(lt=O.parameters)==null?void 0:lt.docs,source:{originalSource:`{
  args: {
    allowSelectingInstalled: false,
    notice: 'No project is selected, so a resource you choose here will be downloaded to this computer but not added to a text collection.'
  }
}`,...(ut=(ct=O.parameters)==null?void 0:ct.docs)==null?void 0:ut.source},description:{story:"`allowSelectingInstalled={false}` greys out the Installed section while leaving Available to\nDownload pickable — for a caller that can install a resource but has nothing to do with one\nalready on disk.",...(ht=(dt=O.parameters)==null?void 0:dt.docs)==null?void 0:ht.description}}};var mt,pt,gt,wt,yt;G.parameters={...G.parameters,docs:{...(mt=G.parameters)==null?void 0:mt.docs,source:{originalSource:`{
  args: {
    allResources: [LONG_NAME_RESOURCE],
    selectedResourceIds: []
  },
  play: async ({
    canvasElement
  }) => expectNoHorizontalScroll(canvasElement)
}`,...(gt=(pt=G.parameters)==null?void 0:pt.docs)==null?void 0:gt.source},description:{story:`A resource whose names are far wider than the 560px dialog this file's decorator renders. The
columns truncate; the list must not gain a horizontal scrollbar, which hides the language column
off the right edge and is never the right answer for a name that is merely long.

Asserted in a real browser rather than jsdom on purpose: jsdom has no layout, so \`scrollWidth\`
and \`clientWidth\` are both 0 there and the check would pass no matter what the CSS said.`,...(yt=(wt=G.parameters)==null?void 0:wt.docs)==null?void 0:yt.description}}};var ft,bt,Nt,vt,xt;M.parameters={...M.parameters,docs:{...(ft=M.parameters)==null?void 0:ft.docs,source:{originalSource:`{
  decorators: [Story => <div className="tw:flex tw:min-h-0 tw:w-[320px] tw:flex-col">
        <Story />
      </div>],
  args: {
    allResources: [LONG_NAME_RESOURCE],
    selectedResourceIds: []
  },
  play: async ({
    canvasElement
  }) => expectNoHorizontalScroll(canvasElement)
}`,...(Nt=(bt=M.parameters)==null?void 0:bt.docs)==null?void 0:Nt.source},description:{story:`The same guard at a deliberately narrow width. The defect is reported against two conditions — a
long name AND a small dialog — and either one alone can pass: at the file-wide 560px the columns
still have room to absorb a long name that a narrower dialog would push past the edge. The inner
wrapper constrains the content inside the meta decorator's fixed-width shell, since a story-level
decorator nests inside that one rather than replacing it.`,...(xt=(vt=M.parameters)==null?void 0:vt.docs)==null?void 0:xt.description}}};var Rt,St,Et,_t,Lt;q.parameters={...q.parameters,docs:{...(Rt=q.parameters)==null?void 0:Rt.docs,source:{originalSource:`{
  args: {
    teamResourceIds: ['selected-1'],
    onRemove: resource => console.log('Removed:', resource)
  },
  play: async ({
    canvasElement
  }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('Team resources')).toBeVisible();
    await expect(canvas.getByRole('button', {
      name: /RVR60/
    })).toBeVisible();
    // The team row is not a control at all, so there is nothing to activate.
    await expect(canvas.queryByRole('button', {
      name: /NIV/
    })).toBeNull();

    // The table keeps Tab out of its cells, so a keyboard user reaches the remove button from its
    // row. Run in a browser: the table's arrow keys skip elements jsdom reports as zero-size.
    const removeButton = canvas.getByRole('button', {
      name: /RVR60/
    });
    const row = removeButton.closest('tr');
    if (!row) throw new Error('RVR60 row not found');
    row.focus();
    await userEvent.keyboard('{ArrowRight}');
    await waitFor(() => expect(removeButton).toHaveFocus());
  }
}`,...(Et=(St=q.parameters)==null?void 0:St.docs)==null?void 0:Et.source},description:{story:`A panel's picker, where the selected resources are split by who can remove them: the team's,
locked, and the user's own, each with a remove button that takes it off the user's list. NIV is
the team's here.`,...(Lt=(_t=q.parameters)==null?void 0:_t.docs)==null?void 0:Lt.description}}};var Tt,kt,At,jt,Dt;F.parameters={...F.parameters,docs:{...(Tt=F.parameters)==null?void 0:Tt.docs,source:{originalSource:`{
  args: {
    teamResourceIds: ['selected-1']
  }
}`,...(At=(kt=F.parameters)==null?void 0:kt.docs)==null?void 0:At.source},description:{story:`The split without removal: the team's resources locked and the user's own listed, with no remove
buttons. The Text Collection opens the picker this way when it has nowhere to write a removal.`,...(Dt=(jt=F.parameters)==null?void 0:jt.docs)==null?void 0:Dt.description}}};var Bt,It,Pt,Ct,Ut;z.parameters={...z.parameters,docs:{...(Bt=z.parameters)==null?void 0:Bt.docs,source:{originalSource:`{
  decorators: [Story => <div className="tw:flex tw:min-h-0 tw:w-[320px] tw:flex-col">
        <Story />
      </div>],
  args: {
    allResources: [LONG_NAME_RESOURCE],
    selectedResourceIds: [LONG_NAME_RESOURCE.dblEntryUid],
    teamResourceIds: [LONG_NAME_RESOURCE.dblEntryUid]
  },
  play: async ({
    canvasElement
  }) => expectNoHorizontalScroll(canvasElement)
}`,...(Pt=(It=z.parameters)==null?void 0:It.docs)==null?void 0:Pt.source},description:{story:"A long-named team resource in a narrow dialog. The lock sits in the same fixed-width slot as the\ncheck mark, so the row truncates instead of scrolling — see `LongNamesDoNotScrollHorizontally`.",...(Ut=(Ct=z.parameters)==null?void 0:Ct.docs)==null?void 0:Ut.description}}};var Ot,Gt,Mt,qt,Ft;H.parameters={...H.parameters,docs:{...(Ot=H.parameters)==null?void 0:Ot.docs,source:{originalSource:`{
  decorators: [Story => <div className="tw:flex tw:min-h-0 tw:w-[320px] tw:flex-col">
        <Story />
      </div>],
  args: {
    allResources: [LONG_NAME_RESOURCE],
    selectedResourceIds: [LONG_NAME_RESOURCE.dblEntryUid],
    teamResourceIds: [],
    onRemove: resource => console.log('Removed:', resource)
  },
  play: async ({
    canvasElement
  }) => expectNoHorizontalScroll(canvasElement)
}`,...(Mt=(Gt=H.parameters)==null?void 0:Gt.docs)==null?void 0:Mt.source},description:{story:`A long-named resource of the user's own in a narrow dialog. Its remove button sits in the same
fixed-width slot as the check mark, so the row truncates instead of scrolling.`,...(Ft=(qt=H.parameters)==null?void 0:qt.docs)==null?void 0:Ft.description}}};var zt,Ht,Wt,Vt,Kt;W.parameters={...W.parameters,docs:{...(zt=W.parameters)==null?void 0:zt.docs,source:{originalSource:`{
  name: 'Many Languages (~130)',
  args: {
    allResources: MANY_LANGUAGE_RESOURCES,
    selectedResourceIds: []
  },
  play: async ({
    canvasElement,
    step
  }) => {
    // The language popover portals out of the canvas, so query the whole document.
    const body = within(canvasElement.ownerDocument.body);
    await step('Open the language filter', async () => {
      await userEvent.click(body.getByRole('combobox'));
    });
    await step('The search box is localized, not built from an English template', async () => {
      await expect(await body.findByPlaceholderText('Search languages…')).toBeInTheDocument();
    });
    await step('Languages with installed resources come first, alphabetically', async () => {
      const leadingLabels = getOfferedLanguages(canvasElement.ownerDocument).slice(0, MANY_LANGUAGE_INSTALLED_LANGUAGES.length);
      await expect(leadingLabels).toEqual([...MANY_LANGUAGE_INSTALLED_LANGUAGES].sort((a, b) => a.localeCompare(b)));
    });
    await step('The list overflows and scrolls rather than showing everything', async () => {
      const list = getLanguageList(canvasElement.ownerDocument);
      // A catalogue-sized language list must not fit — if it does, the fixture stopped being
      // representative and the scroll affordance below is untested.
      await expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
    });
    await step('A below-the-fold cue marks the list as continuing past the fold', async () => {
      // The negative control is the Default story, whose four languages fit and draw no cue.
      // Appearance takes an effect plus a re-render, so it is awaited like the retirements below.
      await waitFor(async () => {
        await expect(canvasElement.ownerDocument.querySelector('[data-slot="command-list-scroll-cue"]')).not.toBeNull();
      });
    });
    await step('Scrolling to the end retires the cue', async () => {
      const list = getLanguageList(canvasElement.ownerDocument);
      list.scrollTop = list.scrollHeight;

      // Covers the hook's \`scroll\` listener: without it the cue would stay drawn at the bottom of
      // a list the user has already reached the end of.
      await waitFor(async () => {
        await expect(canvasElement.ownerDocument.querySelector('[data-slot="command-list-scroll-cue"]')).toBeNull();
      });
      list.scrollTop = 0;
    });
    await step('Filtering to a short list retires the cue and re-measures', async () => {
      const searchBox = await body.findByPlaceholderText('Search languages…');
      await userEvent.type(searchBox, 'Amhar');

      // Covers the hook's MutationObserver: the scroller's own box never changes size, only its
      // content does, so a resize observer alone would leave the cue drawn over a 1-row list.
      await waitFor(async () => {
        await expect(canvasElement.ownerDocument.querySelector('[data-slot="command-list-scroll-cue"]')).toBeNull();
      });
    });
    await step('A query matching no language shows the localized empty message', async () => {
      const searchBox = await body.findByPlaceholderText('Search languages…');
      await userEvent.clear(searchBox);
      await userEvent.type(searchBox, 'zzzznotalanguage');
      await expect(await body.findByText('No languages found')).toBeInTheDocument();
    });
  }
}`,...(Wt=(Ht=W.parameters)==null?void 0:Ht.docs)==null?void 0:Wt.source},description:{story:`A catalogue-sized language spread (~130 languages, a handful installed). Open the language filter
here to see the scrolling, the installed-first ordering, and the per-language counts — the other
stories have too few languages for the list to overflow at all.`,...(Kt=(Vt=W.parameters)==null?void 0:Vt.docs)==null?void 0:Kt.description}}};var Yt,$t,Xt,Jt,Qt;V.parameters={...V.parameters,docs:{...(Yt=V.parameters)==null?void 0:Yt.docs,source:{originalSource:`{
  name: 'Many Languages, Scripture only',
  args: {
    allResources: MANY_LANGUAGE_RESOURCES,
    selectedResourceIds: [],
    resourceType: 'ScriptureResource'
  },
  play: async ({
    canvasElement,
    step
  }) => {
    const body = within(canvasElement.ownerDocument.body);
    await step('Open the language filter', async () => {
      await userEvent.click(body.getByRole('combobox'));
    });
    await step('The offered languages are exactly those with a Scripture resource', async () => {
      const offered = new Set(getOfferedLanguages(canvasElement.ownerDocument));

      // Pins the \`resourceType\` argument at the call site: without it every language in the
      // catalogue is offered, and selecting one of these lands on an empty list. Derived from the
      // fixture rather than hardcoded, so it stays honest if the fixture changes.
      const scriptureLanguages = new Set(MANY_LANGUAGE_RESOURCES.filter(r => r.type === 'ScriptureResource').map(r => r.bestLanguageName));
      const languagesWithoutScripture = [...new Set(MANY_LANGUAGE_RESOURCES.map(r => r.bestLanguageName))].filter(language => !scriptureLanguages.has(language));
      await expect(languagesWithoutScripture.length).toBeGreaterThan(0);
      await expect(languagesWithoutScripture.filter(language => offered.has(language))).toEqual([]);
      // ...and the scoping does not over-filter: every language with a Scripture resource is offered.
      await expect([...offered].sort()).toEqual([...scriptureLanguages].sort());
    });
  }
}`,...(Xt=($t=V.parameters)==null?void 0:$t.docs)==null?void 0:Xt.source},description:{story:`The same catalogue scoped to Scripture resources. Languages that only have non-Scripture
resources are absent from the language filter, so no selection can produce an empty list.`,...(Qt=(Jt=V.parameters)==null?void 0:Jt.docs)==null?void 0:Qt.description}}};var Zt,ea,ta,aa,ra;K.parameters={...K.parameters,docs:{...(Zt=K.parameters)==null?void 0:Zt.docs,source:{originalSource:`{
  args: {
    getDisabledReason: resource => resource.displayName === 'ESV' || resource.displayName === 'NLT' ? 'Not available for this translation' : undefined
  }
}`,...(ta=(ea=K.parameters)==null?void 0:ea.docs)==null?void 0:ta.source},description:{story:`Some rows cannot be picked, e.g. texts whose license prohibits their use as a model or base for a
new translation. They stay listed, dimmed with a lock icon, and the reason shows in a tooltip on
hover or keyboard focus. The consumer supplies the reason; the one here is sample text.`,...(ra=(aa=K.parameters)==null?void 0:aa.docs)==null?void 0:ra.description}}};const Us=["Default","WithResourceTypeFilter","NoResults","CatalogFailedToLoad","NoResultsForFilter","EmptyAlreadySelected","LargeResourceList","WithNotice","NoticeWithFailedCatalog","InstalledNotSelectable","LongNamesDoNotScrollHorizontally","LongNamesDoNotScrollHorizontallyWhenNarrow","WithTeamAndUserResources","WithTeamAndUserResourcesNotRemovable","LongTeamResourceWhenNarrow","LongUserResourceWhenNarrow","ManyLanguages","ManyLanguagesScopedToScripture","WithDisabledRows"];export{I as CatalogFailedToLoad,X as Default,Z as EmptyAlreadySelected,O as InstalledNotSelectable,ee as LargeResourceList,G as LongNamesDoNotScrollHorizontally,M as LongNamesDoNotScrollHorizontallyWhenNarrow,z as LongTeamResourceWhenNarrow,H as LongUserResourceWhenNarrow,W as ManyLanguages,V as ManyLanguagesScopedToScripture,Q as NoResults,P as NoResultsForFilter,U as NoticeWithFailedCatalog,K as WithDisabledRows,C as WithNotice,J as WithResourceTypeFilter,q as WithTeamAndUserResources,F as WithTeamAndUserResourcesNotRemovable,Us as __namedExportsOrder,Cs as default};
