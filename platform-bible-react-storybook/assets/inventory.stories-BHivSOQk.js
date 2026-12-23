import{r as u,j as e}from"./iframe-Cq8a1JGS.js";import{D as ze}from"./data-table.component-Kunr2k5b.js";import{T as Me,b as Oe,c as F,d as U,e as De,f as W}from"./table-CKe_cS1W.js";import{f as He,E as Pe,G as $,H as Fe}from"./index-Djqx9YCk.js";import{u as Ue}from"./content-zoom-text.context-xnPERUFQ.js";import{C as We}from"./checkbox-DfCCg2PK.js";import{I as $e}from"./input-zLygtgkW.js";import{L as Be}from"./label-DaV9N9xr.js";import{S as B,a as K,b as Y,c as Q,d as g}from"./select-CEfc8mxW.js";import{T as pe,a as de,b as me,c as he}from"./tooltip-DfNs8CLA.js";import{T as Ke,a as z}from"./toggle-group-BNPF8r6D.js";import{c as Ye}from"./utils-Dvaozg0g.js";import{C as Qe}from"./circle-check-fj5wTJpi.js";import{C as Je}from"./circle-x-DhHVja3H.js";import{C as Xe}from"./circle-question-mark-IBWVrFea.js";import{A as Ze}from"./arrow-up-DXMHsjxO.js";import{c as Le}from"./createLucideIcon-BsJxg_Ye.js";import"./preload-helper-Dp1pzeXC.js";import"./index-Dk0PdW1J.js";import"./button-CyNKh28y.js";import"./index-83JzeEEy.js";import"./index-DF2uChiO.js";import"./dropdown-menu-BnvZD48z.js";import"./menu.context-S9bEzQEM.js";import"./use-dismiss-on-window-blur.hook-CWBSJeDE.js";import"./z-index-BnRf5LmQ.js";import"./createReactComponent-DR7dQpMH.js";import"./IconChevronRight-CurrJ7TT.js";import"./index-D6zRA7lC.js";import"./index-BYd0uXTX.js";import"./index-DaSKi_X8.js";import"./index-DBBkNrsj.js";import"./index-yZ3d9K54.js";import"./index-BudKTcMX.js";import"./index-Dhts6FCC.js";import"./index-2BBIBuRM.js";import"./index-BitccHqk.js";import"./index-B5uSAfo7.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-Caaxc7eQ.js";import"./index-C9UGViOF.js";import"./index-DB_zS7jk.js";import"./IconCheck-DA_p8iR2.js";import"./funnel-LZYS7NYb.js";import"./arrow-left-_Ee_OiTT.js";import"./arrow-right-BtCOBOaC.js";import"./skeleton-C1BX6UxL.js";import"./focus.util-Crvqw_yA.js";import"./index.es-CMr98bIc.js";import"./index-oeFolKwe.js";import"./index-D_iAePuV.js";import"./index-CULk00VV.js";import"./IconSelector-CShQPaZt.js";import"./index-BdQq_4o_.js";import"./index-BUT01rox.js";import"./portal-container.context-CFQChV31.js";/**
 * @license lucide-react v1.8.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const et=[["path",{d:"M12 5v14",key:"s699le"}],["path",{d:"m19 12-7 7-7-7",key:"1idqje"}]],tt=Le("arrow-down",et);function rt(t){const r=[];let o=0;const n=/\\\\(.+?)\\\\/g;let s;for(;(s=n.exec(t))!==null;)s.index>o&&r.push(t.substring(o,s.index)),r.push(e.jsx("strong",{children:s[1]},s.index)),o=n.lastIndex;return o<t.length&&r.push(t.substring(o)),r.length>0?r:[t]}function fe({occurrenceData:t,setScriptureReference:r,localizedStrings:o,classNameForText:n}){const s=Ue(),i=o["%webView_inventory_occurrences_table_header_reference%"],l=o["%webView_inventory_occurrences_table_header_occurrence%"],p=u.useMemo(()=>{const c=[],m=new Set;return t.forEach(w=>{const T=`${w.reference.book}:${w.reference.chapterNum}:${w.reference.verseNum}:${w.text}`;m.has(T)||(m.add(T),c.push(w))}),c},[t]);return e.jsxs(Me,{stickyHeader:!0,children:[e.jsx(Oe,{stickyHeader:!0,children:e.jsxs(F,{children:[e.jsx(U,{children:i}),e.jsx(U,{children:l})]})}),e.jsx(De,{children:p.length>0&&p.map(c=>e.jsxs(F,{onClick:()=>{r(c.reference)},children:[e.jsx(W,{children:He(c.reference,"English")}),e.jsx(W,{className:n,"data-platform-content-zoom-root":s["data-platform-content-zoom-root"],"data-platform-content-zoom-label":s["data-platform-content-zoom-label"],children:rt(c.text)})]},`${c.reference.book} ${c.reference.chapterNum}:${c.reference.verseNum}-${c.text}`))})]})}fe.__docgenInfo={description:`Table that shows occurrences of specified inventory item(s). The first column shows the related
scripture reference. The second column shows the snippet of scripture that contains the specified
inventory item`,methods:[],displayName:"OccurrencesTable",props:{occurrenceData:{required:!0,tsType:{name:"Array",elements:[{name:"signature",type:"object",raw:`{
  /** Reference to scripture where the item appears */
  reference: SerializedVerseRef;
  /** Snippet of scripture that contains the occurrence */
  text: string;
}`,signature:{properties:[{key:"reference",value:{name:"SerializedVerseRef",required:!0},description:"Reference to scripture where the item appears"},{key:"text",value:{name:"string",required:!0},description:"Snippet of scripture that contains the occurrence"}]}}],raw:"InventoryItemOccurrence[]"},description:"Data that contains scriptures references and snippets of scripture"},setScriptureReference:{required:!0,tsType:{name:"signature",type:"function",raw:"(scriptureReference: SerializedVerseRef) => void",signature:{arguments:[{type:{name:"SerializedVerseRef"},name:"scriptureReference"}],return:{name:"void"}}},description:"Callback function that is executed when the scripture reference is changed"},localizedStrings:{required:!0,tsType:{name:"LanguageStrings"},description:`Object with all localized strings that the OccurrencesTable needs to work well across multiple
languages`},classNameForText:{required:!1,tsType:{name:"string"},description:"Class name to apply to the occurrence text"}}};const nt=t=>{if(t==="asc")return e.jsx(Ze,{className:"tw:h-4 tw:w-4"});if(t==="desc")return e.jsx(tt,{className:"tw:h-4 tw:w-4"})},I=(t,r,o)=>e.jsx(pe,{children:e.jsxs(de,{children:[e.jsxs(me,{className:Ye("tw:flex tw:w-full tw:justify-start",o),variant:"ghost",onClick:()=>t.toggleSorting(void 0),children:[e.jsx("span",{className:"tw:w-6 tw:max-w-fit tw:flex-1 tw:overflow-hidden tw:text-ellipsis",children:r}),nt(t.getIsSorted())]}),e.jsx(he,{side:"bottom",children:r})]})}),ve=t=>({accessorKey:"item",accessorFn:r=>r.items[0],header:({column:r})=>I(r,t)}),ot=(t,r)=>({accessorKey:`item${r}`,accessorFn:o=>o.items[r],header:({column:o})=>I(o,t)}),we=t=>({accessorKey:"count",header:({column:r})=>I(r,t,"tw:justify-end"),cell:({row:r})=>e.jsx("div",{className:"tw:flex tw:justify-end tw:tabular-nums",children:r.getValue("count")})}),M=(t,r,o,n,s,i)=>{let l=[...o];t.forEach(c=>{r==="approved"?l.includes(c)||l.push(c):l=l.filter(m=>m!==c)}),n(l);let p=[...s];t.forEach(c=>{r==="unapproved"?p.includes(c)||p.push(c):p=p.filter(m=>m!==c)}),i(p)},st=(t,r,o,n,s)=>({accessorKey:"status",header:({column:i})=>I(i,t,"tw:justify-center"),cell:({row:i})=>{const l=i.getValue("status"),p=i.getValue("item");return e.jsx("div",{className:"tw:flex tw:justify-center",children:e.jsxs(Ke,{value:l,variant:"outline",type:"single",className:"tw:gap-0",children:[e.jsx(z,{onClick:c=>{c.stopPropagation(),M([p],"approved",r,o,n,s)},value:"approved",className:"tw:rounded-e-none tw:border-e-0",children:e.jsx(Qe,{})}),e.jsx(z,{onClick:c=>{c.stopPropagation(),M([p],"unapproved",r,o,n,s)},value:"unapproved",className:"tw:rounded-none",children:e.jsx(Je,{})}),e.jsx(z,{onClick:c=>{c.stopPropagation(),M([p],"unknown",r,o,n,s)},value:"unknown",className:"tw:rounded-s-none tw:border-s-0",children:e.jsx(Xe,{})})]})})}});I.__docgenInfo={description:`Generates a responsive column header for inventory columns with tooltip and sorting functionality

@param column The column received from ColumnDef.header
@param label The label field to display in the header and tooltip
@returns A ReactNode representing the header`,methods:[],displayName:"getInventoryHeader"};const at=(t,r,o)=>o.includes(t)?"unapproved":r.includes(t)?"approved":"unknown",J=[],ct=(t,r,o)=>{let n=t;return r!=="all"&&(n=n.filter(s=>r==="approved"&&s.status==="approved"||r==="unapproved"&&s.status==="unapproved"||r==="unknown"&&s.status==="unknown")),o!==""&&(n=n.filter(s=>s.items[0].includes(o))),n},it=(t,r,o)=>t.map(n=>{const s=$(n.key)?n.key:n.key[0];return{items:$(n.key)?[n.key]:n.key,count:n.count,status:n.status||at(s,r,o),occurrences:n.occurrences||[]}}),f=(t,r)=>t[r]??r;function S({inventoryItems:t,setVerseRef:r,localizedStrings:o,additionalItemsLabels:n,hasStatus:s=!0,approvedItems:i=J,unapprovedItems:l=J,scope:p,onScopeChange:c,columns:m,id:w,areInventoryItemsLoading:T=!1,classNameForVerseText:ge,onItemSelected:D}){const ke=f(o,"%webView_inventory_all%"),xe=f(o,"%webView_inventory_approved%"),Ie=f(o,"%webView_inventory_unapproved%"),Se=f(o,"%webView_inventory_unknown%"),be=f(o,"%webView_inventory_scope_currentBook%"),Te=f(o,"%webView_inventory_scope_chapter%"),Ne=f(o,"%webView_inventory_scope_verse%"),_e=f(o,"%webView_inventory_filter_text%"),H=f(o,"%webView_inventory_show_additional_items%"),je=f(o,"%webView_inventory_no_results%"),[y,Ce]=u.useState(!1),[R,Ve]=u.useState("all"),[A,Re]=u.useState(""),[q,E]=u.useState([]),G=u.useMemo(()=>{const a=t??[];return a.length===0?[]:it(a,i,l)},[t,i,l]),k=u.useMemo(()=>{if(y)return G;const a=[];return G.forEach(d=>{const v=d.items[0],h=a.find(x=>x.items[0]===v);h?(h.count+=d.count,h.occurrences=h.occurrences.concat(d.occurrences)):a.push({items:[v],count:d.count,occurrences:d.occurrences,status:d.status})}),a},[y,G]),b=u.useMemo(()=>k.length===0?[]:ct(k,R,A),[k,R,A]),Ae=u.useMemo(()=>{var v,h;if(!y)return m;const a=(v=n==null?void 0:n.tableHeaders)==null?void 0:v.length;if(!a)return m;const d=[];for(let x=0;x<a;x++)d.push(ot(((h=n==null?void 0:n.tableHeaders)==null?void 0:h[x])||"Additional Item",x+1));return[...d,...m]},[n==null?void 0:n.tableHeaders,m,y]);u.useEffect(()=>{b.length===0?E([]):b.length===1&&E(b[0].items)},[b]);const qe=(a,d)=>{d.setRowSelection(()=>{const h={};return h[a.index]=!0,h});const v=a.original.items;E(v),D&&v.length>0&&D(v[0])},Ee=a=>{if(a==="book"||a==="chapter"||a==="verse")c(a);else throw new Error(`Invalid scope value: ${a}`)},Ge=a=>{if(a==="all"||a==="approved"||a==="unapproved"||a==="unknown")Ve(a);else throw new Error(`Invalid status filter value: ${a}`)},P=u.useMemo(()=>{if(k.length===0||q.length===0)return[];const a=k.filter(d=>Pe(y?d.items:[d.items[0]],q));if(a.length>1)throw new Error("Selected item is not unique");return a.length===0?[]:a[0].occurrences},[q,y,k]);return e.jsx("div",{id:w,className:"pr-twp tw:h-full tw:overflow-auto",children:e.jsxs("div",{className:"tw:flex tw:h-full tw:w-full tw:min-w-min tw:flex-col",children:[e.jsxs("div",{className:"tw:flex tw:items-stretch",style:{contain:"inline-size"},children:[s&&e.jsxs(B,{onValueChange:a=>Ge(a),defaultValue:R,children:[e.jsx(K,{className:"tw:m-1 tw:w-auto tw:flex-1",children:e.jsx(Y,{placeholder:"Select filter"})}),e.jsxs(Q,{children:[e.jsx(g,{value:"all",children:ke}),e.jsx(g,{value:"approved",children:xe}),e.jsx(g,{value:"unapproved",children:Ie}),e.jsx(g,{value:"unknown",children:Se})]})]}),e.jsxs(B,{onValueChange:a=>Ee(a),defaultValue:p,children:[e.jsx(K,{className:"tw:m-1 tw:w-auto tw:flex-1",children:e.jsx(Y,{placeholder:"Select scope"})}),e.jsxs(Q,{children:[e.jsx(g,{value:"book",children:be}),e.jsx(g,{value:"chapter",children:Te}),e.jsx(g,{value:"verse",children:Ne})]})]}),e.jsx($e,{className:"tw:m-1 tw:flex-1 tw:rounded-md tw:border",placeholder:_e,value:A,onChange:a=>{Re(a.target.value)}}),n&&e.jsx(pe,{children:e.jsxs(de,{children:[e.jsx(me,{asChild:!0,children:e.jsxs("div",{className:"tw:m-1 tw:flex tw:w-fit tw:min-w-[26px] tw:items-center tw:rounded-md tw:border",children:[e.jsx(We,{className:"tw:m-1 tw:shrink-0",checked:y,onCheckedChange:a=>{Ce(a)}}),e.jsx(Be,{className:"tw:m-1 tw:truncate",children:(n==null?void 0:n.checkboxText)??H})]})}),e.jsx(he,{children:(n==null?void 0:n.checkboxText)??H})]})})]}),e.jsx("div",{className:"tw:m-1 tw:flex-1 tw:overflow-auto tw:rounded-md tw:border",children:e.jsx(ze,{columns:Ae,data:b,onRowClickHandler:qe,stickyHeader:!0,isLoading:T,noResultsMessage:je})}),P.length>0&&e.jsx("div",{className:"tw:m-1 tw:flex-1 tw:overflow-auto tw:rounded-md tw:border",children:e.jsx(fe,{classNameForText:ge,occurrenceData:P,setScriptureReference:r,localizedStrings:o})})]})})}S.__docgenInfo={description:"Inventory component that is used to view and control the status of provided project settings",methods:[],displayName:"Inventory",props:{inventoryItems:{required:!0,tsType:{name:"union",raw:"InventorySummaryItem[] | undefined",elements:[{name:"Array",elements:[{name:"signature",type:"object",raw:`{
  /** The item key (e.g., character, word, etc.) */
  key: string | string[];
  /** Total count of occurrences */
  count: number;
  /** Status of the item */
  status?: Status;
  /** Detailed occurrences - optional, loaded on demand */
  occurrences?: InventoryItemOccurrence[];
}`,signature:{properties:[{key:"key",value:{name:"union",raw:"string | string[]",elements:[{name:"string"},{name:"Array",elements:[{name:"string"}],raw:"string[]"}],required:!0},description:"The item key (e.g., character, word, etc.)"},{key:"count",value:{name:"number",required:!0},description:"Total count of occurrences"},{key:"status",value:{name:"union",raw:"'approved' | 'unapproved' | 'unknown'",elements:[{name:"literal",value:"'approved'"},{name:"literal",value:"'unapproved'"},{name:"literal",value:"'unknown'"}],required:!1},description:"Status of the item"},{key:"occurrences",value:{name:"Array",elements:[{name:"signature",type:"object",raw:`{
  /** Reference to scripture where the item appears */
  reference: SerializedVerseRef;
  /** Snippet of scripture that contains the occurrence */
  text: string;
}`,signature:{properties:[{key:"reference",value:{name:"SerializedVerseRef",required:!0},description:"Reference to scripture where the item appears"},{key:"text",value:{name:"string",required:!0},description:"Snippet of scripture that contains the occurrence"}]}}],raw:"InventoryItemOccurrence[]",required:!1},description:"Detailed occurrences - optional, loaded on demand"}]}}],raw:"InventorySummaryItem[]"},{name:"undefined"}]},description:"The inventory items that the inventory should be populated with"},setVerseRef:{required:!0,tsType:{name:"signature",type:"function",raw:"(scriptureReference: SerializedVerseRef) => void",signature:{arguments:[{type:{name:"SerializedVerseRef"},name:"scriptureReference"}],return:{name:"void"}}},description:"Callback function that is executed when the scripture reference is changed"},localizedStrings:{required:!0,tsType:{name:"signature",type:"object",raw:`{
  [localizedInventoryKey in (typeof INVENTORY_STRING_KEYS)[number]]?: LocalizedStringValue;
}`,signature:{properties:[{key:{name:"unknown[number]",raw:"(typeof INVENTORY_STRING_KEYS)[number]",required:!1},value:{name:"LocalizedStringValue"}}]}},description:`Object with all localized strings that the Inventory needs to work well across multiple
languages. When using this component with Platform.Bible, you can import
\`INVENTORY_STRING_KEYS\` from this library, pass it in to the Platform's localization hook, and
pass the localized keys that are returned by the hook into this prop.`},additionalItemsLabels:{required:!1,tsType:{name:"signature",type:"object",raw:`{
  checkboxText?: string;
  tableHeaders?: string[];
}`,signature:{properties:[{key:"checkboxText",value:{name:"string",required:!1}},{key:"tableHeaders",value:{name:"Array",elements:[{name:"string"}],raw:"string[]",required:!1}}]}},description:`Text labels for control elements and additional column headers in case your Inventory has more
than one item to show (e.g. The 'Preceding Marker' in the Markers Inventory)`},scope:{required:!0,tsType:{name:"union",raw:"'selectedText' | 'verse' | 'chapter' | 'book' | 'selectedBooks'",elements:[{name:"literal",value:"'selectedText'"},{name:"literal",value:"'verse'"},{name:"literal",value:"'chapter'"},{name:"literal",value:"'book'"},{name:"literal",value:"'selectedBooks'"}]},description:"Scope of scripture that the inventory will operate on"},onScopeChange:{required:!0,tsType:{name:"signature",type:"function",raw:"(scope: Scope) => void",signature:{arguments:[{type:{name:"union",raw:"'selectedText' | 'verse' | 'chapter' | 'book' | 'selectedBooks'",elements:[{name:"literal",value:"'selectedText'"},{name:"literal",value:"'verse'"},{name:"literal",value:"'chapter'"},{name:"literal",value:"'book'"},{name:"literal",value:"'selectedBooks'"}]},name:"scope"}],return:{name:"void"}}},description:"Callback function that is executed when the scope is changed from the Inventory"},columns:{required:!0,tsType:{name:"Array",elements:[{name:"TSColumnDef",elements:[{name:"signature",type:"object",raw:`{
  /**
   * The item (e.g. a character in the characters inventory, a marker in the marker inventory) In
   * most cases the array will only have one element. In case of additional items (e.g. the
   * preceding marker in the markers check), the primary item should be stored in the first index.
   * To show additional items in the inventory, make sure to configure the \`additionalItemsLabels\`
   * prop for the Inventory component
   */
  items: string[];
  /** The number of times this item occurs in the selected scope */
  count: number;
  /** The status of this item (see documentation for \`Status\` type for more information) */
  status: Status;
  /** Occurrences of this item in the scripture text for the selected scope */
  occurrences: InventoryItemOccurrence[];
}`,signature:{properties:[{key:"items",value:{name:"Array",elements:[{name:"string"}],raw:"string[]",required:!0},description:`The item (e.g. a character in the characters inventory, a marker in the marker inventory) In
most cases the array will only have one element. In case of additional items (e.g. the
preceding marker in the markers check), the primary item should be stored in the first index.
To show additional items in the inventory, make sure to configure the \`additionalItemsLabels\`
prop for the Inventory component`},{key:"count",value:{name:"number",required:!0},description:"The number of times this item occurs in the selected scope"},{key:"status",value:{name:"union",raw:"'approved' | 'unapproved' | 'unknown'",elements:[{name:"literal",value:"'approved'"},{name:"literal",value:"'unapproved'"},{name:"literal",value:"'unknown'"}],required:!0},description:"The status of this item (see documentation for `Status` type for more information)"},{key:"occurrences",value:{name:"Array",elements:[{name:"signature",type:"object",raw:`{
  /** Reference to scripture where the item appears */
  reference: SerializedVerseRef;
  /** Snippet of scripture that contains the occurrence */
  text: string;
}`,signature:{properties:[{key:"reference",value:{name:"SerializedVerseRef",required:!0},description:"Reference to scripture where the item appears"},{key:"text",value:{name:"string",required:!0},description:"Snippet of scripture that contains the occurrence"}]}}],raw:"InventoryItemOccurrence[]",required:!0},description:"Occurrences of this item in the scripture text for the selected scope"}]}},{name:"unknown"}],raw:"TSColumnDef<TData, TValue>"}],raw:"ColumnDef<InventoryTableData>[]"},description:`Column definitions for the Inventory data table. The most commonly used column definitions are
pre-configured for your convenience and can be imported (e.g. inventoryItemColumn,
inventoryAdditionalItemColumn inventoryCountColumn, and inventoryStatusColumn). If you need any
other columns you can add these yourself`},id:{required:!1,tsType:{name:"string"},description:"Unique identifier for the Inventory component"},areInventoryItemsLoading:{required:!1,tsType:{name:"boolean"},description:"Whether the inventory items are still loading",defaultValue:{value:"false",computed:!1}},classNameForVerseText:{required:!1,tsType:{name:"string"},description:"Class name to apply to the provided occurrence verse text in the `OccurrencesTable` component"},onItemSelected:{required:!1,tsType:{name:"signature",type:"function",raw:"(itemKey: string) => void",signature:{arguments:[{type:{name:"string"},name:"itemKey"}],return:{name:"void"}}},description:"Optional callback that is called when an item is selected. Receives the selected item key."},hasStatus:{defaultValue:{value:"true",computed:!1},required:!1},approvedItems:{defaultValue:{value:"[]",computed:!1},required:!1},unapprovedItems:{defaultValue:{value:"[]",computed:!1},required:!1}}};const V={"%webView_inventory_all%":"All items","%webView_inventory_approved%":"Approved items","%webView_inventory_unapproved%":"Unapproved items","%webView_inventory_unknown%":"Unknown items","%webView_inventory_filter_text%":"Filter text...","%webView_inventory_show_additional_items%":"Show Additional Items","%webView_inventory_occurrences_table_header_occurrence%":"Occurrence","%webView_inventory_occurrences_table_header_reference%":"Reference","%webView_inventory_scope_currentBook%":"Current book","%webView_inventory_scope_chapter%":"Current chapter","%webView_inventory_scope_verse%":"Current verse","%webView_inventory_no_results%":"No results."},ut=[{key:"the the",count:1,occurrences:[{reference:{book:"JHN",chapterNum:1,verseNum:1},text:"In the the beginning was the Word"}]},{key:"and and",count:1,occurrences:[{reference:{book:"GEN",chapterNum:1,verseNum:3},text:"And and God said, Let there be light"}]},{key:"is is",count:1,occurrences:[{reference:{book:"PSA",chapterNum:25,verseNum:8},text:"God is is good and merciful"}]},{key:"word  word",count:1,occurrences:[{reference:{book:"MAT",chapterNum:4,verseNum:4},text:"Every word  word has meaning"}]}],ye="book",O=(t,r,o,n,s,i,l)=>[ve(t),we(r),st(o,n,s,i,l)],mr={title:"Advanced/Inventory",component:S,tags:["autodocs"],decorators:[t=>e.jsx("div",{className:"tw:p-4",children:e.jsx(t,{})})]},N={render:()=>{const[t,r]=u.useState(["the the"]),[o,n]=u.useState(["and and","word  word"]);return e.jsx(S,{inventoryItems:ut,setVerseRef:s=>console.log("Set verse ref:",s),localizedStrings:V,approvedItems:t,unapprovedItems:o,scope:ye,onScopeChange:s=>console.log("Scope changed:",s),columns:O("Item","Count","Status",t,r,o,n)})},parameters:{docs:{description:{story:"A complete inventory component for reviewing and managing translation checking items."}}}},_={render:()=>{const t=[{key:"the the",count:1,occurrences:[{reference:{book:"GEN",chapterNum:1,verseNum:1},text:"In the the beginning was the Word"}]},{key:"and and",count:1,occurrences:[{reference:{book:"GEN",chapterNum:1,verseNum:3},text:"And and God said, Let there be light"}]},{key:"is is",count:1,occurrences:[{reference:{book:"PSA",chapterNum:25,verseNum:8},text:"God is is good and merciful"}]}],[r,o]=u.useState(["and and"]),[n,s]=u.useState(["the the","is is"]);return e.jsx(S,{inventoryItems:t,setVerseRef:i=>console.log("Set verse ref:",i),localizedStrings:V,approvedItems:r,unapprovedItems:n,scope:"chapter",onScopeChange:i=>console.log("Scope changed:",i),columns:O("Repeated Words","Count","Status",r,o,n,s)})},parameters:{docs:{description:{story:"Inventory component specifically configured for repeated words checking."}}}};function X(t,r){const o=Fe(r),n=new RegExp(`(^|[\\s.])${o}([\\s.]|$)`);return t.find(s=>n.test(s))}const Z=["xt - Cross Reference - Target References","toc2 - File - Short Table of Contents Text","fig - Auxiliary - Figure/Illustration/Map","f - Footnote","fq - Footnote - Footnote Translation Quotation"],lt=[ve("Marker"),we("Count"),{accessorKey:"styleName",accessorFn:t=>X(Z,t.items[0])||"unknownMarkerLabel",header:({column:t})=>I(t,"Style Name"),cell:({row:t})=>{const r=t.getValue("item");return X(Z,r)||"unknownMarkerLabel"}}],j={render:()=>{const t=[{key:["xt","p"],count:3,occurrences:[{reference:{book:"GEN",chapterNum:1,verseNum:1},text:"In the beginning God created the heavens and the earth."}]},{key:["f","v"],count:5,occurrences:[{reference:{book:"GEN",chapterNum:1,verseNum:3},text:'And God said, "Let there be light," and there was light.'}]},{key:["toc2","c"],count:1,occurrences:[{reference:{book:"PSA",chapterNum:25,verseNum:8},text:"The LORD is good and upright; therefore he instructs sinners in his ways."}]},{key:["fig","p"],count:2,occurrences:[{reference:{book:"GEN",chapterNum:1,verseNum:28},text:'God blessed them and said to them, "Be fruitful and increase in number."'}]}];return e.jsx(S,{inventoryItems:t,setVerseRef:r=>console.log("Set verse ref:",r),localizedStrings:V,hasStatus:!1,additionalItemsLabels:{checkboxText:"Show Preceding Markers",tableHeaders:["Preceding Markers"]},scope:"chapter",onScopeChange:r=>console.log("Scope changed:",r),columns:lt})},parameters:{docs:{description:{story:"Inventory component for checking markers. Markers have no statuses, so there is no status filter or column."}}}},C={render:()=>{const[t,r]=u.useState([]),[o,n]=u.useState([]);return e.jsx(S,{inventoryItems:[],setVerseRef:s=>console.log("Set verse ref:",s),localizedStrings:V,approvedItems:t,unapprovedItems:o,scope:ye,onScopeChange:s=>console.log("Scope changed:",s),columns:O("Item","Count","Status",t,r,o,n)})},parameters:{docs:{description:{story:"Inventory component with no items to display."}}}};var L,ee,te;N.parameters={...N.parameters,docs:{...(L=N.parameters)==null?void 0:L.docs,source:{originalSource:`{
  render: () => {
    const [approvedItems, setApprovedItems] = useState<string[]>(['the the']);
    const [unapprovedItems, setUnapprovedItems] = useState<string[]>(['and and', 'word  word']);
    return <Inventory inventoryItems={sampleInventoryItems} setVerseRef={(ref: SerializedVerseRef) => console.log('Set verse ref:', ref)} localizedStrings={localizedStrings} approvedItems={approvedItems} unapprovedItems={unapprovedItems} scope={defaultScope} onScopeChange={(scope: Scope) => console.log('Scope changed:', scope)} columns={createColumns('Item', 'Count', 'Status', approvedItems, setApprovedItems, unapprovedItems, setUnapprovedItems)} />;
  },
  parameters: {
    docs: {
      description: {
        story: 'A complete inventory component for reviewing and managing translation checking items.'
      }
    }
  }
}`,...(te=(ee=N.parameters)==null?void 0:ee.docs)==null?void 0:te.source}}};var re,ne,oe;_.parameters={..._.parameters,docs:{...(re=_.parameters)==null?void 0:re.docs,source:{originalSource:`{
  render: () => {
    const repeatedWordsItems: InventorySummaryItem[] = [{
      key: 'the the',
      count: 1,
      occurrences: [{
        reference: {
          book: 'GEN',
          chapterNum: 1,
          verseNum: 1
        },
        text: 'In the the beginning was the Word'
      }]
    }, {
      key: 'and and',
      count: 1,
      occurrences: [{
        reference: {
          book: 'GEN',
          chapterNum: 1,
          verseNum: 3
        },
        text: 'And and God said, Let there be light'
      }]
    }, {
      key: 'is is',
      count: 1,
      occurrences: [{
        reference: {
          book: 'PSA',
          chapterNum: 25,
          verseNum: 8
        },
        text: 'God is is good and merciful'
      }]
    }];
    const [approvedItems, setApprovedItems] = useState<string[]>(['and and']);
    const [unapprovedItems, setUnapprovedItems] = useState<string[]>(['the the', 'is is']);
    return <Inventory inventoryItems={repeatedWordsItems} setVerseRef={(ref: SerializedVerseRef) => console.log('Set verse ref:', ref)} localizedStrings={localizedStrings} approvedItems={approvedItems} unapprovedItems={unapprovedItems} scope="chapter" onScopeChange={(scope: Scope) => console.log('Scope changed:', scope)} columns={createColumns('Repeated Words', 'Count', 'Status', approvedItems, setApprovedItems, unapprovedItems, setUnapprovedItems)} />;
  },
  parameters: {
    docs: {
      description: {
        story: 'Inventory component specifically configured for repeated words checking.'
      }
    }
  }
}`,...(oe=(ne=_.parameters)==null?void 0:ne.docs)==null?void 0:oe.source}}};var se,ae,ce;j.parameters={...j.parameters,docs:{...(se=j.parameters)==null?void 0:se.docs,source:{originalSource:`{
  render: () => {
    const markersItems: InventorySummaryItem[] = [{
      key: ['xt', 'p'],
      count: 3,
      occurrences: [{
        reference: {
          book: 'GEN',
          chapterNum: 1,
          verseNum: 1
        },
        text: 'In the beginning God created the heavens and the earth.'
      }]
    }, {
      key: ['f', 'v'],
      count: 5,
      occurrences: [{
        reference: {
          book: 'GEN',
          chapterNum: 1,
          verseNum: 3
        },
        text: 'And God said, "Let there be light," and there was light.'
      }]
    }, {
      key: ['toc2', 'c'],
      count: 1,
      occurrences: [{
        reference: {
          book: 'PSA',
          chapterNum: 25,
          verseNum: 8
        },
        text: 'The LORD is good and upright; therefore he instructs sinners in his ways.'
      }]
    }, {
      key: ['fig', 'p'],
      count: 2,
      occurrences: [{
        reference: {
          book: 'GEN',
          chapterNum: 1,
          verseNum: 28
        },
        text: 'God blessed them and said to them, "Be fruitful and increase in number."'
      }]
    }];
    return <Inventory inventoryItems={markersItems} setVerseRef={(ref: SerializedVerseRef) => console.log('Set verse ref:', ref)} localizedStrings={localizedStrings} hasStatus={false} additionalItemsLabels={{
      checkboxText: 'Show Preceding Markers',
      tableHeaders: ['Preceding Markers']
    }} scope="chapter" onScopeChange={(scope: Scope) => console.log('Scope changed:', scope)} columns={markerColumns} />;
  },
  parameters: {
    docs: {
      description: {
        story: 'Inventory component for checking markers. Markers have no statuses, so there is no status filter or column.'
      }
    }
  }
}`,...(ce=(ae=j.parameters)==null?void 0:ae.docs)==null?void 0:ce.source}}};var ie,ue,le;C.parameters={...C.parameters,docs:{...(ie=C.parameters)==null?void 0:ie.docs,source:{originalSource:`{
  render: () => {
    const [approvedItems, setApprovedItems] = useState<string[]>([]);
    const [unapprovedItems, setUnapprovedItems] = useState<string[]>([]);
    return <Inventory inventoryItems={[]} setVerseRef={(ref: SerializedVerseRef) => console.log('Set verse ref:', ref)} localizedStrings={localizedStrings} approvedItems={approvedItems} unapprovedItems={unapprovedItems} scope={defaultScope} onScopeChange={(scope: Scope) => console.log('Scope changed:', scope)} columns={createColumns('Item', 'Count', 'Status', approvedItems, setApprovedItems, unapprovedItems, setUnapprovedItems)} />;
  },
  parameters: {
    docs: {
      description: {
        story: 'Inventory component with no items to display.'
      }
    }
  }
}`,...(le=(ue=C.parameters)==null?void 0:ue.docs)==null?void 0:le.source}}};const hr=["Default","RepeatedWords","MarkersInventory","EmptyInventory"];export{N as Default,C as EmptyInventory,j as MarkersInventory,_ as RepeatedWords,hr as __namedExportsOrder,mr as default};
