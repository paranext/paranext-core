import{j as e}from"./iframe-BqVhymvD.js";import{S as s}from"./skeleton-NTAxNe9f.js";import"./preload-helper-Dp1pzeXC.js";import"./utils-Dvaozg0g.js";const E={title:"Shadcn/Skeleton",component:s,tags:["autodocs"],argTypes:{className:{control:"text"}}},t={args:{className:"tw:h-4 tw:w-64"}},a={render:()=>e.jsxs("div",{className:"tw:flex tw:items-center tw:space-x-4",children:[e.jsx(s,{className:"tw:h-12 tw:w-12 tw:rounded-full"}),e.jsxs("div",{className:"tw:space-y-2",children:[e.jsx(s,{className:"tw:h-4 tw:w-[250px]"}),e.jsx(s,{className:"tw:h-4 tw:w-[200px]"})]})]}),parameters:{docs:{description:{story:"A skeleton loading state for a card with avatar and text, similar to the original example."}}}},r={render:()=>e.jsxs("div",{className:"tw:space-y-4",children:[e.jsxs("div",{children:[e.jsx("h4",{className:"tw:mb-2 tw:text-sm tw:font-medium",children:"Rectangles"}),e.jsxs("div",{className:"tw:space-y-2",children:[e.jsx(s,{className:"tw:h-4 tw:w-full"}),e.jsx(s,{className:"tw:h-4 tw:w-5/6"}),e.jsx(s,{className:"tw:h-4 tw:w-4/6"})]})]}),e.jsxs("div",{children:[e.jsx("h4",{className:"tw:mb-2 tw:text-sm tw:font-medium",children:"Circles"}),e.jsxs("div",{className:"tw:flex tw:gap-2",children:[e.jsx(s,{className:"tw:h-8 tw:w-8 tw:rounded-full"}),e.jsx(s,{className:"tw:h-10 tw:w-10 tw:rounded-full"}),e.jsx(s,{className:"tw:h-12 tw:w-12 tw:rounded-full"})]})]}),e.jsxs("div",{children:[e.jsx("h4",{className:"tw:mb-2 tw:text-sm tw:font-medium",children:"Custom Shapes"}),e.jsxs("div",{className:"tw:space-y-2",children:[e.jsx(s,{className:"tw:h-6 tw:w-24 tw:rounded-md"}),e.jsx(s,{className:"tw:h-8 tw:w-32 tw:rounded-lg"}),e.jsx(s,{className:"tw:h-20 tw:w-20 tw:rounded-xl"})]})]})]}),parameters:{docs:{description:{story:"Different skeleton shapes including rectangles, circles, and custom rounded shapes."}}}},l={render:()=>e.jsx("div",{className:"tw:space-y-3",children:Array.from({length:5}).map((n,C)=>e.jsxs("div",{className:"tw:flex tw:items-center tw:space-x-3",children:[e.jsx(s,{className:"tw:h-10 tw:w-10 tw:rounded-full"}),e.jsxs("div",{className:"tw:space-y-2",children:[e.jsx(s,{className:"tw:h-3 tw:w-32"}),e.jsx(s,{className:"tw:h-3 tw:w-24"})]})]},`skeleton-item-${C}`))}),parameters:{docs:{description:{story:"A skeleton loading state for a list of items."}}}},w={render:()=>e.jsxs("div",{className:"tw:space-y-4",children:[e.jsx(s,{className:"tw:h-8 tw:w-3/4"}),e.jsx(s,{className:"tw:h-4 tw:w-full"}),e.jsx(s,{className:"tw:h-4 tw:w-full"}),e.jsx(s,{className:"tw:h-4 tw:w-5/6"}),e.jsx(s,{className:"tw:h-32 tw:w-full tw:rounded-md"}),e.jsx(s,{className:"tw:h-4 tw:w-full"}),e.jsx(s,{className:"tw:h-4 tw:w-4/5"})]}),parameters:{docs:{description:{story:"A skeleton loading state for an article with title, text, and image."}}}},c={render:n=>e.jsxs("div",{className:"tw:space-y-4",children:[e.jsx(s,{...n}),e.jsx("p",{className:"tw:text-sm tw:text-muted-foreground",children:"Use the controls to adjust the skeleton styling."})]}),args:{className:"tw:h-6 tw:w-48"},parameters:{docs:{description:{story:"An interactive skeleton where you can experiment with properties using the controls."}}}};var o,d,m;t.parameters={...t.parameters,docs:{...(o=t.parameters)==null?void 0:o.docs,source:{originalSource:`{
  args: {
    className: 'tw:h-4 tw:w-64'
  }
}`,...(m=(d=t.parameters)==null?void 0:d.docs)==null?void 0:m.source}}};var i,h,p;a.parameters={...a.parameters,docs:{...(i=a.parameters)==null?void 0:i.docs,source:{originalSource:`{
  render: () => <div className="tw:flex tw:items-center tw:space-x-4">
      <Skeleton className="tw:h-12 tw:w-12 tw:rounded-full" />
      <div className="tw:space-y-2">
        <Skeleton className="tw:h-4 tw:w-[250px]" />
        <Skeleton className="tw:h-4 tw:w-[200px]" />
      </div>
    </div>,
  parameters: {
    docs: {
      description: {
        story: 'A skeleton loading state for a card with avatar and text, similar to the original example.'
      }
    }
  }
}`,...(p=(h=a.parameters)==null?void 0:h.docs)==null?void 0:p.source}}};var u,x,N;r.parameters={...r.parameters,docs:{...(u=r.parameters)==null?void 0:u.docs,source:{originalSource:`{
  render: () => <div className="tw:space-y-4">
      <div>
        <h4 className="tw:mb-2 tw:text-sm tw:font-medium">Rectangles</h4>
        <div className="tw:space-y-2">
          <Skeleton className="tw:h-4 tw:w-full" />
          <Skeleton className="tw:h-4 tw:w-5/6" />
          <Skeleton className="tw:h-4 tw:w-4/6" />
        </div>
      </div>
      <div>
        <h4 className="tw:mb-2 tw:text-sm tw:font-medium">Circles</h4>
        <div className="tw:flex tw:gap-2">
          <Skeleton className="tw:h-8 tw:w-8 tw:rounded-full" />
          <Skeleton className="tw:h-10 tw:w-10 tw:rounded-full" />
          <Skeleton className="tw:h-12 tw:w-12 tw:rounded-full" />
        </div>
      </div>
      <div>
        <h4 className="tw:mb-2 tw:text-sm tw:font-medium">Custom Shapes</h4>
        <div className="tw:space-y-2">
          <Skeleton className="tw:h-6 tw:w-24 tw:rounded-md" />
          <Skeleton className="tw:h-8 tw:w-32 tw:rounded-lg" />
          <Skeleton className="tw:h-20 tw:w-20 tw:rounded-xl" />
        </div>
      </div>
    </div>,
  parameters: {
    docs: {
      description: {
        story: 'Different skeleton shapes including rectangles, circles, and custom rounded shapes.'
      }
    }
  }
}`,...(N=(x=r.parameters)==null?void 0:x.docs)==null?void 0:N.source}}};var f,v,j;l.parameters={...l.parameters,docs:{...(f=l.parameters)==null?void 0:f.docs,source:{originalSource:`{
  render: () => <div className="tw:space-y-3">
      {Array.from({
      length: 5
    }).map((_, i) =>
    // Items generated from a count; index is the only meaningful key here
    // eslint-disable-next-line react/no-array-index-key
    <div key={\`skeleton-item-\${i}\`} className="tw:flex tw:items-center tw:space-x-3">
          <Skeleton className="tw:h-10 tw:w-10 tw:rounded-full" />
          <div className="tw:space-y-2">
            <Skeleton className="tw:h-3 tw:w-32" />
            <Skeleton className="tw:h-3 tw:w-24" />
          </div>
        </div>)}
    </div>,
  parameters: {
    docs: {
      description: {
        story: 'A skeleton loading state for a list of items.'
      }
    }
  }
}`,...(j=(v=l.parameters)==null?void 0:v.docs)==null?void 0:j.source}}};var g,k,y;w.parameters={...w.parameters,docs:{...(g=w.parameters)==null?void 0:g.docs,source:{originalSource:`{
  render: () => <div className="tw:space-y-4">
      <Skeleton className="tw:h-8 tw:w-3/4" />
      <Skeleton className="tw:h-4 tw:w-full" />
      <Skeleton className="tw:h-4 tw:w-full" />
      <Skeleton className="tw:h-4 tw:w-5/6" />
      <Skeleton className="tw:h-32 tw:w-full tw:rounded-md" />
      <Skeleton className="tw:h-4 tw:w-full" />
      <Skeleton className="tw:h-4 tw:w-4/5" />
    </div>,
  parameters: {
    docs: {
      description: {
        story: 'A skeleton loading state for an article with title, text, and image.'
      }
    }
  }
}`,...(y=(k=w.parameters)==null?void 0:k.docs)==null?void 0:y.source}}};var S,A,b;c.parameters={...c.parameters,docs:{...(S=c.parameters)==null?void 0:S.docs,source:{originalSource:`{
  render: args => <div className="tw:space-y-4">
      <Skeleton {...args} />
      <p className="tw:text-sm tw:text-muted-foreground">
        Use the controls to adjust the skeleton styling.
      </p>
    </div>,
  args: {
    className: 'tw:h-6 tw:w-48'
  },
  parameters: {
    docs: {
      description: {
        story: 'An interactive skeleton where you can experiment with properties using the controls.'
      }
    }
  }
}`,...(b=(A=c.parameters)==null?void 0:A.docs)==null?void 0:b.source}}};const L=["Default","Card","Shapes","List","Article","Interactive"];export{w as Article,a as Card,t as Default,c as Interactive,l as List,r as Shapes,L as __namedExportsOrder,E as default};
