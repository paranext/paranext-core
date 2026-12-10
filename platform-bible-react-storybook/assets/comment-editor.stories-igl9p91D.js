import{r,j as t}from"./iframe-BqVhymvD.js";import{f as M,a as p,e as G,E as H,b as W}from"./editor-utils-DMWwE0Rb.js";import{B as Y}from"./button-CJjE8xuV.js";import{C as F,c as V,e as J}from"./command-DLtW3WAC.js";import{P as Q,c as X,b as Z}from"./popover-Zm6PWr-g.js";import{C as $}from"./cancel-accept-buttons.component-tl5GgFPg.js";import{d as ee}from"./comment-list.utils-DRtKgMoK.js";import{A as te}from"./at-sign-C_Hqrzji.js";import"./preload-helper-Dp1pzeXC.js";import"./LexicalTable.prod-P8ZDN6dG.js";import"./tooltip-D2AoUjJm.js";import"./utils-Dvaozg0g.js";import"./z-index-BnRf5LmQ.js";import"./portal-container.context-B763D8TM.js";import"./index-B9ibTAxE.js";import"./index-ZxI48_mX.js";import"./index-C2V3EPPW.js";import"./index-DyTyIAGl.js";import"./index-C3urX8nI.js";import"./index-CGGfckMq.js";import"./index-Dt3LJWVH.js";import"./index-BB_oP_II.js";import"./index-6muXQ6PE.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-1_eQXerM.js";import"./index-CQTiUAgD.js";import"./index-BODpQFKG.js";import"./dialog-Cc4Tc8qo.js";import"./createReactComponent-Df_jlw4U.js";import"./index-D267UgQS.js";import"./index-J0C2fMl-.js";import"./toggle-group-Dg7tizEZ.js";import"./index-83JzeEEy.js";import"./index-Bovqq9c6.js";import"./index-Bw6j6SEk.js";import"./italic-DPHjlvtH.js";import"./createLucideIcon-yGzz0lPT.js";import"./content-zoom-text.context-D_Xnhw3_.js";import"./input-group-B6H0xCGE.js";import"./input-NM2UcMXl.js";import"./IconCheck-DfiPO2ml.js";import"./use-dismiss-on-window-blur.hook-Z50hPiRE.js";import"./button-group-SmxHDeYl.js";import"./separator-D_TdBBR5.js";import"./x-DZjKpXZb.js";import"./check-eSoTNqcS.js";import"./platform.util-BDAocOJX.js";const oe={root:{children:[{children:[{detail:0,format:0,mode:"normal",style:"",text:"",type:"text",version:1}],direction:"ltr",format:"",indent:0,type:"paragraph",version:1,textFormat:0,textStyle:""}],direction:"ltr",format:"",indent:0,type:"root",version:1}};function g(o,n){return o===""?n["%commentEditor_unassigned%"]??"Unassigned":o==="Team"?n["%commentEditor_team%"]??"Team":o}function P({assignableUsers:o,onSave:n,onClose:h,localizedStrings:s,initialAssignedUser:D}){const[i,L]=r.useState(oe),[c,O]=r.useState(D),[R,l]=r.useState(!1),z=r.useRef(void 0),f=r.useRef(null);r.useEffect(()=>{let e=!0;const v=f.current;if(!v)return;const q=setTimeout(()=>{e&&M(v)},300);return()=>{e=!1,clearTimeout(q)}},[]);const w=r.useCallback(()=>{if(!p(i))return;const e=G(i);n(e,c)},[i,n,c]),B=s["%commentEditor_placeholder%"]??"Type your comment here...",K=s["%commentEditor_assignTo_label%"]??"Assign to";return t.jsxs("div",{className:"pr-twp tw:grid tw:gap-3",children:[t.jsxs("div",{className:"tw:flex tw:items-center tw:justify-between",children:[t.jsx("span",{className:"tw:text-sm tw:font-medium",children:K}),t.jsx($,{onCancelClick:h,onAcceptClick:w,canAccept:p(i),localizedStrings:s,acceptLabel:s["%commentEditor_saveButton_tooltip%"]})]}),t.jsx("div",{className:"tw:flex tw:items-center tw:gap-2",children:t.jsxs(Q,{open:R,onOpenChange:l,children:[t.jsx(X,{asChild:!0,children:t.jsxs(Y,{variant:"outline",className:"tw:flex tw:w-full tw:items-center tw:justify-start tw:gap-2",disabled:o.length===0,children:[t.jsx(te,{className:"tw:h-4 tw:w-4"}),t.jsx("span",{children:g(c!==void 0?c:"",s)})]})}),t.jsx(Z,{className:"tw:w-auto tw:p-0",align:"start",onKeyDown:e=>{e.key==="Escape"&&(e.stopPropagation(),l(!1))},children:t.jsx(F,{children:t.jsx(V,{children:o.map(e=>t.jsx(J,{onSelect:()=>{O(e||void 0),l(!1)},className:"tw:flex tw:items-center",children:t.jsx("span",{children:g(e,s)})},e||"unassigned"))})})})]})}),t.jsx("div",{ref:f,role:"textbox",tabIndex:-1,className:"tw:outline-hidden",onKeyDownCapture:e=>{e.key==="Escape"?(e.preventDefault(),e.stopPropagation(),h()):ee(e)&&(e.preventDefault(),e.stopPropagation(),p(i)&&w())},onKeyDown:e=>{W(e),(e.key==="Enter"||e.key===" ")&&e.stopPropagation()},children:t.jsx(H,{editorSerializedState:i,onSerializedChange:e=>L(e),placeholder:B,onClear:e=>{z.current=e}})})]})}P.__docgenInfo={description:`Component to create a new project comment from within the scripture editor

@param CommentEditorProps - The properties for the comment editor component`,methods:[],displayName:"CommentEditor",props:{assignableUsers:{required:!0,tsType:{name:"Array",elements:[{name:"string"}],raw:"string[]"},description:"List of users that can be assigned to the new comment thread"},onSave:{required:!0,tsType:{name:"signature",type:"function",raw:"(contents: string, assignedUser?: string) => void",signature:{arguments:[{type:{name:"string"},name:"contents"},{type:{name:"string"},name:"assignedUser"}],return:{name:"void"}}},description:`External function to handle saving the new comment

@param contents HTML content of the comment
@param assignedUser Optional user to assign the comment to`},onClose:{required:!0,tsType:{name:"signature",type:"function",raw:"() => void",signature:{arguments:[],return:{name:"void"}}},description:`External function to handle closing the comment editor. Gets called when the editor is closed
without saving changes`},localizedStrings:{required:!0,tsType:{name:"signature",type:"object",raw:`{
  [localizedKey in (typeof COMMENT_EDITOR_STRING_KEYS)[number]]?: string;
}`,signature:{properties:[{key:{name:"unknown[number]",raw:"(typeof COMMENT_EDITOR_STRING_KEYS)[number]",required:!1},value:{name:"string"}}]}},description:"Localized strings to be passed to the comment editor component"},initialAssignedUser:{required:!1,tsType:{name:"string"},description:`The user to pre-select in the "Assign to" dropdown when the editor opens. Used to persist the
last chosen assignee across consecutive comment creations within a session.`}}};const u={"%acceptButton_tooltip%":"Save","%cancelButton_tooltip%":"Cancel","%commentEditor_saveButton_tooltip%":"Save comment","%commentEditor_placeholder%":"Type your comment here...","%commentEditor_assignTo_label%":"Assign to","%commentEditor_unassigned%":"Unassigned","%commentEditor_team%":"Team"},I=["","Team","Alice","Bob","Charlie"],Qe={title:"Advanced/CommentEditor",component:P,tags:["autodocs"],decorators:[o=>t.jsx("div",{className:"tw:w-80",children:t.jsx(o,{})})],argTypes:{assignableUsers:{control:"object"}}},d={args:{assignableUsers:I,localizedStrings:u,onSave:(o,n)=>{console.log("Comment saved:",{contents:o,assignedUser:n})},onClose:()=>{console.log("Editor closed")}}},a={args:{assignableUsers:I,localizedStrings:u,initialAssignedUser:"Alice",onSave:(o,n)=>{console.log("Comment saved:",{contents:o,assignedUser:n})},onClose:()=>{console.log("Editor closed")}}},m={args:{assignableUsers:[],localizedStrings:u,onSave:(o,n)=>{console.log("Comment saved:",{contents:o,assignedUser:n})},onClose:()=>{console.log("Editor closed")}}};var E,C,y;d.parameters={...d.parameters,docs:{...(E=d.parameters)==null?void 0:E.docs,source:{originalSource:`{
  args: {
    assignableUsers: mockAssignableUsers,
    localizedStrings: commentEditorLocalizedStrings,
    onSave: (contents, assignedUser) => {
      console.log('Comment saved:', {
        contents,
        assignedUser
      });
    },
    onClose: () => {
      console.log('Editor closed');
    }
  }
}`,...(y=(C=d.parameters)==null?void 0:C.docs)==null?void 0:y.source}}};var x,S,b,U,A;a.parameters={...a.parameters,docs:{...(x=a.parameters)==null?void 0:x.docs,source:{originalSource:`{
  args: {
    assignableUsers: mockAssignableUsers,
    localizedStrings: commentEditorLocalizedStrings,
    initialAssignedUser: 'Alice',
    onSave: (contents, assignedUser) => {
      console.log('Comment saved:', {
        contents,
        assignedUser
      });
    },
    onClose: () => {
      console.log('Editor closed');
    }
  }
}`,...(b=(S=a.parameters)==null?void 0:S.docs)==null?void 0:b.source},description:{story:`Story demonstrating the editor with a pre-selected assignee. Simulates opening the editor after a
previous comment was assigned to Alice — the dropdown shows Alice pre-selected.`,...(A=(U=a.parameters)==null?void 0:U.docs)==null?void 0:A.description}}};var T,j,_,N,k;m.parameters={...m.parameters,docs:{...(T=m.parameters)==null?void 0:T.docs,source:{originalSource:`{
  args: {
    assignableUsers: [],
    localizedStrings: commentEditorLocalizedStrings,
    onSave: (contents, assignedUser) => {
      console.log('Comment saved:', {
        contents,
        assignedUser
      });
    },
    onClose: () => {
      console.log('Editor closed');
    }
  }
}`,...(_=(j=m.parameters)==null?void 0:j.docs)==null?void 0:_.source},description:{story:"Story demonstrating the editor when no users are available for assignment",...(k=(N=m.parameters)==null?void 0:N.docs)==null?void 0:k.description}}};const Xe=["Default","WithInitialAssignee","NoAssignableUsers"];export{d as Default,m as NoAssignableUsers,a as WithInitialAssignee,Xe as __namedExportsOrder,Qe as default};
