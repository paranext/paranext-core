import{r as c,j as e}from"./iframe-BoUSDgV_.js";import{S as n}from"./search-bar.component-DbbPQPZq.js";import"./preload-helper-Dp1pzeXC.js";import"./button-CGvhUUaX.js";import"./index-83JzeEEy.js";import"./utils-Dvaozg0g.js";import"./index-CzSCV-_P.js";import"./input-BKisMHzQ.js";import"./search-Df35WVcT.js";import"./createLucideIcon-D3-BDH06.js";import"./x-Cd-eNRkB.js";const{fn:d}=__STORYBOOK_MODULE_TEST__;function l({initialValue:r="",onSearch:a,...o}){const[i,s]=c.useState(r),t=c.useCallback(h=>{s(h),a==null||a(h)},[a]);return e.jsx(n,{...o,value:i,onSearch:t})}const te={title:"Basics/SearchBar",component:n,tags:["autodocs"],argTypes:{onSearch:{action:"search"},placeholder:{control:"text"},value:{control:"text"},isFullWidth:{control:"boolean"},isDisabled:{control:"boolean"}}},u={render:()=>e.jsx(l,{onSearch:d()}),parameters:{docs:{description:{story:"A basic search bar with default placeholder."}}}},m={render:()=>e.jsx(l,{placeholder:"Search for items...",onSearch:d()}),parameters:{docs:{description:{story:"A search bar with custom placeholder text."}}}},p={render:()=>e.jsx(l,{placeholder:"Full width search",isFullWidth:!0,onSearch:d()}),parameters:{docs:{description:{story:"A search bar that takes up the full width of its container."}}}},S={render:()=>e.jsx(l,{placeholder:"Disabled search",isDisabled:!0,onSearch:d()}),parameters:{docs:{description:{story:"A disabled search bar that cannot be interacted with."}}}},y={render:()=>e.jsx(l,{initialValue:"Initial search term",placeholder:"Search...",onSearch:d()}),parameters:{docs:{description:{story:"A search bar with an initial value."}}}},b={render:r=>{const[a,o]=c.useState(""),[i,s]=c.useState("");let t;const h=v=>{o(v),clearTimeout(t),t=setTimeout(()=>{var f;s(v),(f=r.onSearch)==null||f.call(r,v)},500)};return e.jsxs("div",{className:"tw:space-y-4",children:[e.jsx(n,{...r,value:a,onSearch:h}),e.jsxs("div",{className:"tw:text-sm tw:text-muted-foreground",children:[e.jsxs("div",{children:["Current input: ",e.jsx("code",{children:a||"(empty)"})]}),e.jsxs("div",{children:["Debounced search: ",e.jsx("code",{children:i||"(empty)"})]})]})]})},args:{placeholder:"Type to search (debounced)...",onSearch:d()},parameters:{docs:{description:{story:"A search bar with debounced search functionality - search is triggered 500ms after typing stops."}}}},w={render:()=>{const[r,a]=c.useState(""),[o,i]=c.useState(""),[s,t]=c.useState("");return e.jsxs("div",{className:"tw:space-y-4",children:[e.jsxs("div",{children:[e.jsx("label",{className:"tw:mb-2 tw:block tw:text-sm tw:font-medium",children:"Default Search"}),e.jsx(n,{value:r,onSearch:a,placeholder:"Search..."})]}),e.jsxs("div",{children:[e.jsx("label",{className:"tw:mb-2 tw:block tw:text-sm tw:font-medium",children:"Full Width Search"}),e.jsx(n,{value:o,onSearch:i,placeholder:"Full width search...",isFullWidth:!0})]}),e.jsxs("div",{children:[e.jsx("label",{className:"tw:mb-2 tw:block tw:text-sm tw:font-medium",children:"Disabled Search"}),e.jsx(n,{value:s,onSearch:t,placeholder:"Disabled...",isDisabled:!0})]})]})},parameters:{docs:{description:{story:"Different search bar variants showing various configurations."}}}},x={render:r=>{const[a,o]=c.useState(""),i=s=>{var t;o(s),(t=r.onSearch)==null||t.call(r,s)};return e.jsxs("div",{className:"tw:space-y-4",children:[e.jsx(n,{...r,value:a,onSearch:i}),e.jsxs("div",{className:"tw:text-sm tw:text-muted-foreground",children:["Current search: ",e.jsx("code",{children:a||"(empty)"})]})]})},args:{placeholder:"Type to search...",onSearch:d()},parameters:{docs:{description:{story:"An interactive search bar that shows the current search value."}}}};var j,Q,D;u.parameters={...u.parameters,docs:{...(j=u.parameters)==null?void 0:j.docs,source:{originalSource:`{
  render: () => <SearchBarWithState onSearch={fn()} />,
  parameters: {
    docs: {
      description: {
        story: 'A basic search bar with default placeholder.'
      }
    }
  }
}`,...(D=(Q=u.parameters)==null?void 0:Q.docs)==null?void 0:D.source}}};var g,W,F;m.parameters={...m.parameters,docs:{...(g=m.parameters)==null?void 0:g.docs,source:{originalSource:`{
  render: () => <SearchBarWithState placeholder="Search for items..." onSearch={fn()} />,
  parameters: {
    docs: {
      description: {
        story: 'A search bar with custom placeholder text.'
      }
    }
  }
}`,...(F=(W=m.parameters)==null?void 0:W.docs)==null?void 0:F.source}}};var N,B,A;p.parameters={...p.parameters,docs:{...(N=p.parameters)==null?void 0:N.docs,source:{originalSource:`{
  render: () => <SearchBarWithState placeholder="Full width search" isFullWidth onSearch={fn()} />,
  parameters: {
    docs: {
      description: {
        story: 'A search bar that takes up the full width of its container.'
      }
    }
  }
}`,...(A=(B=p.parameters)==null?void 0:B.docs)==null?void 0:A.source}}};var T,q,k;S.parameters={...S.parameters,docs:{...(T=S.parameters)==null?void 0:T.docs,source:{originalSource:`{
  render: () => <SearchBarWithState placeholder="Disabled search" isDisabled onSearch={fn()} />,
  parameters: {
    docs: {
      description: {
        story: 'A disabled search bar that cannot be interacted with.'
      }
    }
  }
}`,...(k=(q=S.parameters)==null?void 0:q.docs)==null?void 0:k.source}}};var _,V,C;y.parameters={...y.parameters,docs:{...(_=y.parameters)==null?void 0:_.docs,source:{originalSource:`{
  render: () => <SearchBarWithState initialValue="Initial search term" placeholder="Search..." onSearch={fn()} />,
  parameters: {
    docs: {
      description: {
        story: 'A search bar with an initial value.'
      }
    }
  }
}`,...(C=(V=y.parameters)==null?void 0:V.docs)==null?void 0:C.source}}};var E,O,I;b.parameters={...b.parameters,docs:{...(E=b.parameters)==null?void 0:E.docs,source:{originalSource:`{
  render: args => {
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedQuery, setDebouncedQuery] = useState('');
    let timer: ReturnType<typeof setTimeout>;
    const handleSearchDebounced = (query: string) => {
      setSearchQuery(query);
      clearTimeout(timer);
      timer = setTimeout(() => {
        setDebouncedQuery(query);
        args.onSearch?.(query);
      }, 500);
    };
    return <div className="tw:space-y-4">
        <SearchBar {...args} value={searchQuery} onSearch={handleSearchDebounced} />
        <div className="tw:text-sm tw:text-muted-foreground">
          <div>
            Current input: <code>{searchQuery || '(empty)'}</code>
          </div>
          <div>
            Debounced search: <code>{debouncedQuery || '(empty)'}</code>
          </div>
        </div>
      </div>;
  },
  args: {
    placeholder: 'Type to search (debounced)...',
    onSearch: fn()
  },
  parameters: {
    docs: {
      description: {
        story: 'A search bar with debounced search functionality - search is triggered 500ms after typing stops.'
      }
    }
  }
}`,...(I=(O=b.parameters)==null?void 0:O.docs)==null?void 0:I.source}}};var R,P,K;w.parameters={...w.parameters,docs:{...(R=w.parameters)==null?void 0:R.docs,source:{originalSource:`{
  render: () => {
    const [query1, setQuery1] = useState('');
    const [query2, setQuery2] = useState('');
    const [query3, setQuery3] = useState('');
    return <div className="tw:space-y-4">
        <div>
          {/* Story uses a plain <label> without htmlFor; associating it would complicate the demo */}
          {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
          <label className="tw:mb-2 tw:block tw:text-sm tw:font-medium">Default Search</label>
          <SearchBar value={query1} onSearch={setQuery1} placeholder="Search..." />
        </div>
        <div>
          {/* Story uses a plain <label> without htmlFor; associating it would complicate the demo */}
          {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
          <label className="tw:mb-2 tw:block tw:text-sm tw:font-medium">Full Width Search</label>
          <SearchBar value={query2} onSearch={setQuery2} placeholder="Full width search..." isFullWidth />
        </div>
        <div>
          {/* Story uses a plain <label> without htmlFor; associating it would complicate the demo */}
          {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
          <label className="tw:mb-2 tw:block tw:text-sm tw:font-medium">Disabled Search</label>
          <SearchBar value={query3} onSearch={setQuery3} placeholder="Disabled..." isDisabled />
        </div>
      </div>;
  },
  parameters: {
    docs: {
      description: {
        story: 'Different search bar variants showing various configurations.'
      }
    }
  }
}`,...(K=(P=w.parameters)==null?void 0:P.docs)==null?void 0:K.source}}};var L,M,U;x.parameters={...x.parameters,docs:{...(L=x.parameters)==null?void 0:L.docs,source:{originalSource:`{
  render: args => {
    const [searchQuery, setSearchQuery] = useState('');
    const handleSearch = (query: string) => {
      setSearchQuery(query);
      args.onSearch?.(query);
    };
    return <div className="tw:space-y-4">
        <SearchBar {...args} value={searchQuery} onSearch={handleSearch} />
        <div className="tw:text-sm tw:text-muted-foreground">
          Current search: <code>{searchQuery || '(empty)'}</code>
        </div>
      </div>;
  },
  args: {
    placeholder: 'Type to search...',
    onSearch: fn()
  },
  parameters: {
    docs: {
      description: {
        story: 'An interactive search bar that shows the current search value.'
      }
    }
  }
}`,...(U=(M=x.parameters)==null?void 0:M.docs)==null?void 0:U.source}}};const se=["Default","WithPlaceholder","FullWidth","Disabled","WithValue","Debounced","Variants","Interactive"];export{b as Debounced,u as Default,S as Disabled,p as FullWidth,x as Interactive,w as Variants,m as WithPlaceholder,y as WithValue,se as __namedExportsOrder,te as default};
