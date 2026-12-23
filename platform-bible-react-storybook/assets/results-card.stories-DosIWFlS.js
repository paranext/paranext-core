import{r as y,j as e}from"./iframe-Cq8a1JGS.js";import{D as O,a as _,b as A,c as w}from"./dropdown-menu-BnvZD48z.js";import{c as g}from"./utils-Dvaozg0g.js";import{B as F}from"./button-CyNKh28y.js";import{E as M}from"./ellipsis-vertical-B2Bpy4j-.js";import{B as C}from"./badge-Dq4eQUFi.js";import{B as L}from"./book-open-Dr-AAAyF.js";import{C as $}from"./copy-CV9YgkfR.js";import{E as H}from"./external-link-BBeZ4lEY.js";import{S as V}from"./settings-ShpvhTBe.js";import"./preload-helper-Dp1pzeXC.js";import"./menu.context-S9bEzQEM.js";import"./index-83JzeEEy.js";import"./use-dismiss-on-window-blur.hook-CWBSJeDE.js";import"./z-index-BnRf5LmQ.js";import"./createReactComponent-DR7dQpMH.js";import"./IconChevronRight-CurrJ7TT.js";import"./index-D6zRA7lC.js";import"./index-BYd0uXTX.js";import"./index-DaSKi_X8.js";import"./index-DBBkNrsj.js";import"./index-DF2uChiO.js";import"./index-yZ3d9K54.js";import"./index-BudKTcMX.js";import"./index-Dhts6FCC.js";import"./index-2BBIBuRM.js";import"./index-BitccHqk.js";import"./index-B5uSAfo7.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-Caaxc7eQ.js";import"./index-C9UGViOF.js";import"./index-DB_zS7jk.js";import"./IconCheck-DA_p8iR2.js";import"./createLucideIcon-BsJxg_Ye.js";function h({cardKey:s,isSelected:r,onSelect:o,isDenied:i,isHidden:d=!1,className:t,children:c,selectedButtons:l,hoverButtons:n,dropdownContent:x,additionalContent:v,accentColor:f,showDropdownOnHover:b=!1}){const B=a=>{if(a.key==="Enter"||a.key===" "){if(a.target!==a.currentTarget)return;a.preventDefault(),o()}},[I,k]=y.useState(!1);return e.jsxs("div",{hidden:d,onClick:a=>{!(a.target instanceof Node)||!a.currentTarget.contains(a.target)||o()},onKeyDown:B,onMouseEnter:()=>k(!0),onFocus:()=>k(!0),role:"button",tabIndex:0,"aria-pressed":r,className:g("tw:group tw:relative tw:min-w-36 tw:rounded-xl tw:border tw:shadow-none tw:hover:bg-muted/50",{"tw:opacity-50 tw:hover:opacity-100":i&&!r},{"tw:bg-accent":r},{"tw:bg-transparent":!r},t),children:[e.jsxs("div",{className:"tw:flex tw:flex-col tw:gap-2 tw:p-4",children:[e.jsxs("div",{className:"tw:flex tw:justify-between tw:overflow-hidden",children:[e.jsx("div",{className:"tw:min-w-0 tw:flex-1",children:c}),r&&l,!r&&n&&e.jsx("div",{className:"tw:invisible tw:group-hover:visible",children:n}),x&&(r||b&&I)&&e.jsx("div",{className:g(!r&&b&&"tw:invisible tw:group-hover:visible"),children:e.jsxs(O,{children:[e.jsx(_,{className:g(f&&"tw:me-1"),asChild:!0,children:e.jsx(F,{className:"tw:m-1 tw:h-6 tw:w-6",variant:"ghost",size:"icon",onClick:a=>a.stopPropagation(),onFocus:a=>a.stopPropagation(),children:e.jsx(M,{})})}),e.jsx(A,{align:"end",children:x})]})})]}),v&&e.jsx("div",{className:"tw:w-fit tw:min-w-0 tw:max-w-full tw:overflow-hidden",children:v})]}),f&&e.jsx("div",{className:`tw:absolute tw:right-0 tw:top-0 tw:h-full tw:w-2 tw:rounded-r-xl ${f}`})]},s)}h.__docgenInfo={description:`ResultsCard is a base component for displaying scripture-related results in a card format, even
though it is not based on the Card component. It provides common functionality like selection
state, dropdown menus, and expandable content.`,methods:[],displayName:"ResultsCard",props:{cardKey:{required:!0,tsType:{name:"string"},description:"Unique key for the card"},isSelected:{required:!0,tsType:{name:"boolean"},description:"Whether this card is currently selected/focused"},onSelect:{required:!0,tsType:{name:"signature",type:"function",raw:"() => void",signature:{arguments:[],return:{name:"void"}}},description:"Callback function called when the card is clicked"},isDenied:{required:!1,tsType:{name:"boolean"},description:"Whether the content of this card are in a denied state"},isHidden:{required:!1,tsType:{name:"boolean"},description:"Whether the card should be hidden",defaultValue:{value:"false",computed:!1}},className:{required:!1,tsType:{name:"string"},description:"Additional CSS classes to apply to the card"},children:{required:!0,tsType:{name:"ReactNode"},description:"Main content to display on the card"},selectedButtons:{required:!1,tsType:{name:"ReactNode"},description:"Additional buttons to show to the end of the card when selected, before the dropdown menu"},hoverButtons:{required:!1,tsType:{name:"ReactNode"},description:"Additional buttons to show when the card is hovered but not selected"},dropdownContent:{required:!1,tsType:{name:"ReactNode"},description:"Content to show in the dropdown menu when selected"},showDropdownOnHover:{required:!1,tsType:{name:"boolean"},description:"Whether to show the dropdown menu button on hover even when not selected. Defaults to false",defaultValue:{value:"false",computed:!1}},additionalContent:{required:!1,tsType:{name:"ReactNode"},description:"Additional content to show below the main content"},accentColor:{required:!1,tsType:{name:"string"},description:"Color to use for the card's accent border"}}};const{fn:W}=__STORYBOOK_MODULE_TEST__,je={title:"Basics/ResultsCard",component:h,tags:["autodocs"],parameters:{docs:{description:{component:`
A base component for displaying results in a card format. It provides common functionality like selection state, dropdown menus, and expandable content.

**Features:**
- Selectable state with visual feedback
- Optional dropdown menu when selected
- Expandable additional content when selected
- Responsive design with proper accessibility
        `}}},decorators:[s=>e.jsx("div",{className:"tw:max-w-lg tw:p-4",children:e.jsx(s,{})})]},R=e.jsxs(e.Fragment,{children:[e.jsxs(w,{children:[e.jsx(L,{className:"tw:mr-2 tw:h-4 tw:w-4"}),"View Details"]}),e.jsxs(w,{children:[e.jsx($,{className:"tw:mr-2 tw:h-4 tw:w-4"}),"Copy Reference"]}),e.jsxs(w,{children:[e.jsx(H,{className:"tw:mr-2 tw:h-4 tw:w-4"}),"Open in New Tab"]}),e.jsxs(w,{children:[e.jsx(V,{className:"tw:mr-2 tw:h-4 tw:w-4"}),"Settings"]})]}),m={args:{isSelected:!1,onSelect:W(),cardKey:"default-card",children:e.jsxs("div",{className:"tw:space-y-1",children:[e.jsx("h3",{className:"tw:text-lg tw:font-semibold",children:"John 3:16"}),e.jsx("p",{className:"tw:text-sm tw:text-muted-foreground",children:"For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life."})]})}},p={render:()=>{var d;const s=[{key:"check-card-1",title:"GEN 1:1",badges:["Setup required"],description:"Invalid or unknown character: ("},{key:"check-card-2",title:"GEN 1:1",badges:["Setup required"],description:"Invalid or unknown character: (",defaultSelected:!0},{key:"check-card-3",title:"GEN 1:1",badges:["Denied","Setup required"],description:"There's a place in Scotland called Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch, which has the longest place name in Europe.",isDenied:!0}],r=(d=s.find(t=>t.defaultSelected))==null?void 0:d.key,[o,i]=y.useState(r);return e.jsxs("div",{className:"tw:space-y-2",children:[e.jsx("p",{className:"tw:mb-4 tw:text-sm tw:text-muted-foreground",children:"Click a card to select it. Only one card can be selected at a time."}),s.map(t=>{const c=o===t.key;return e.jsx(h,{cardKey:t.key,isSelected:c,isDenied:t.isDenied,accentColor:"tw:bg-blue-500",onSelect:()=>i(n=>n===t.key?void 0:t.key),dropdownContent:R,additionalContent:e.jsx(C,{className:"tw:block tw:min-w-0 tw:max-w-full tw:truncate tw:rounded-md tw:bg-blue-500",children:"Characters Check"}),children:e.jsxs("div",{className:"tw:flex tw:flex-col tw:gap-2",children:[e.jsxs("div",{className:"tw:flex tw:items-center tw:gap-2 tw:overflow-hidden",children:[e.jsx("span",{className:"tw:shrink-0 tw:text-nowrap tw:text-xs tw:font-medium",children:t.title}),t.badges&&t.badges.map(n=>e.jsx(C,{className:"tw:block tw:min-w-0 tw:max-w-full tw:truncate tw:rounded-md",variant:"secondary",children:n},`${t.key}-${n}`))]}),e.jsx("span",{className:"tw:font-regular tw:overflow-hidden tw:text-ellipsis tw:text-xs tw:text-muted-foreground",children:t.description})]})})})]})},parameters:{docs:{description:{story:"Interactive collection of check cards demonstrating different statuses with single-selection behavior."}}}},u={render:()=>{var d;const s=[{key:"find-card-1",title:"GEN 1:1 God",description:"In the beginning God created the heavens and the earth."},{key:"find-card-2",title:"GEN 1:3 God",description:'And God said, "Let there be light," and there was light.',defaultSelected:!0},{key:"find-card-3",title:"GEN 1:5 God",description:'God called the light "day," and the darkness he called "night." And there was evening and there was morning, the first day.'}],r=(d=s.find(t=>t.defaultSelected))==null?void 0:d.key,[o,i]=y.useState(r);return e.jsxs("div",{className:"tw:space-y-2",children:[e.jsx("p",{className:"tw:mb-4 tw:text-sm tw:text-muted-foreground",children:"Click a card to select it. Only one card can be selected at a time."}),s.map(t=>{const c=o===t.key;return e.jsx(h,{cardKey:t.key,isSelected:c,onSelect:()=>i(l=>l===t.key?void 0:t.key),dropdownContent:R,additionalContent:e.jsx("div",{className:"tw:text-xs tw:font-medium tw:text-muted-foreground",children:t.description}),children:e.jsx("div",{className:"tw:text-xs tw:font-medium",children:t.title})})})]})},parameters:{docs:{description:{story:"Interactive collection of check cards demonstrating different statuses with single-selection behavior."}}}};var N,S,j;m.parameters={...m.parameters,docs:{...(N=m.parameters)==null?void 0:N.docs,source:{originalSource:`{
  args: {
    isSelected: false,
    onSelect: fn(),
    cardKey: 'default-card',
    children: <div className="tw:space-y-1">
        <h3 className="tw:text-lg tw:font-semibold">John 3:16</h3>
        <p className="tw:text-sm tw:text-muted-foreground">
          For God so loved the world that he gave his one and only Son, that whoever believes in him
          shall not perish but have eternal life.
        </p>
      </div>
  }
}`,...(j=(S=m.parameters)==null?void 0:S.docs)==null?void 0:j.source}}};var E,G,D;p.parameters={...p.parameters,docs:{...(E=p.parameters)==null?void 0:E.docs,source:{originalSource:`{
  render: () => {
    const checkCards: CardConfig[] = [{
      key: 'check-card-1',
      title: 'GEN 1:1',
      badges: ['Setup required'],
      description: 'Invalid or unknown character: ('
    }, {
      key: 'check-card-2',
      title: 'GEN 1:1',
      badges: ['Setup required'],
      description: 'Invalid or unknown character: (',
      defaultSelected: true
    }, {
      key: 'check-card-3',
      title: 'GEN 1:1',
      badges: ['Denied', 'Setup required'],
      description: "There's a place in Scotland called Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch, which has the longest place name in Europe.",
      isDenied: true
    }];
    const defaultSelectedCard = checkCards.find(card => card.defaultSelected)?.key;
    const [selectedCardKey, setSelectedCardKey] = useState<string | undefined>(defaultSelectedCard);
    return <div className="tw:space-y-2">
        <p className="tw:mb-4 tw:text-sm tw:text-muted-foreground">
          Click a card to select it. Only one card can be selected at a time.
        </p>
        {checkCards.map(card => {
        const isSelected = selectedCardKey === card.key;
        const accentColor = 'tw:bg-blue-500';
        return <ResultsCard cardKey={card.key} isSelected={isSelected} isDenied={card.isDenied} accentColor={accentColor} onSelect={() => setSelectedCardKey(current => current === card.key ? undefined : card.key)} dropdownContent={mockDropdownContent} additionalContent={<Badge className="tw:block tw:min-w-0 tw:max-w-full tw:truncate tw:rounded-md tw:bg-blue-500">
                  Characters Check
                </Badge>}>
              <div className="tw:flex tw:flex-col tw:gap-2">
                <div className="tw:flex tw:items-center tw:gap-2 tw:overflow-hidden">
                  <span className="tw:shrink-0 tw:text-nowrap tw:text-xs tw:font-medium">
                    {card.title}
                  </span>
                  {card.badges && card.badges.map(badge => <Badge key={\`\${card.key}-\${badge}\`} className="tw:block tw:min-w-0 tw:max-w-full tw:truncate tw:rounded-md" variant="secondary">
                        {badge}
                      </Badge>)}
                </div>
                <span className="tw:font-regular tw:overflow-hidden tw:text-ellipsis tw:text-xs tw:text-muted-foreground">
                  {card.description}
                </span>
              </div>
            </ResultsCard>;
      })}
      </div>;
  },
  parameters: {
    docs: {
      description: {
        story: 'Interactive collection of check cards demonstrating different statuses with single-selection behavior.'
      }
    }
  }
}`,...(D=(G=p.parameters)==null?void 0:G.docs)==null?void 0:D.source}}};var K,T,q;u.parameters={...u.parameters,docs:{...(K=u.parameters)==null?void 0:K.docs,source:{originalSource:`{
  render: () => {
    const findCards: CardConfig[] = [{
      key: 'find-card-1',
      title: 'GEN 1:1 God',
      description: 'In the beginning God created the heavens and the earth.'
    }, {
      key: 'find-card-2',
      title: 'GEN 1:3 God',
      description: 'And God said, "Let there be light," and there was light.',
      defaultSelected: true
    }, {
      key: 'find-card-3',
      title: 'GEN 1:5 God',
      description: 'God called the light "day," and the darkness he called "night." And there was evening and there was morning, the first day.'
    }];
    const defaultSelectedCard = findCards.find(card => card.defaultSelected)?.key;
    const [selectedCardKey, setSelectedCardKey] = useState<string | undefined>(defaultSelectedCard);
    return <div className="tw:space-y-2">
        <p className="tw:mb-4 tw:text-sm tw:text-muted-foreground">
          Click a card to select it. Only one card can be selected at a time.
        </p>
        {findCards.map(card => {
        const isSelected = selectedCardKey === card.key;
        return <ResultsCard cardKey={card.key} isSelected={isSelected} onSelect={() => setSelectedCardKey(current => current === card.key ? undefined : card.key)} dropdownContent={mockDropdownContent} additionalContent={<div className="tw:text-xs tw:font-medium tw:text-muted-foreground">
                  {card.description}
                </div>}>
              <div className="tw:text-xs tw:font-medium">{card.title}</div>
            </ResultsCard>;
      })}
      </div>;
  },
  parameters: {
    docs: {
      description: {
        story: 'Interactive collection of check cards demonstrating different statuses with single-selection behavior.'
      }
    }
  }
}`,...(q=(T=u.parameters)==null?void 0:T.docs)==null?void 0:q.source}}};const Ee=["Default","CheckCards","FindCards"];export{p as CheckCards,m as Default,u as FindCards,Ee as __namedExportsOrder,je as default};
