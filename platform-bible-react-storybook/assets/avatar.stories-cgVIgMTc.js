import{j as a}from"./iframe-m6PJQqMq.js";import{A as r,a as e,b as t}from"./avatar-C4reXsUI.js";import"./preload-helper-Dp1pzeXC.js";import"./utils-Dvaozg0g.js";import"./index-B8MY6NrV.js";import"./index-DBuqPY7V.js";import"./index-_xT1Ak5v.js";import"./index-WloPJtP_.js";import"./index-CZqs6PhH.js";const J={title:"Shadcn/Avatar",component:r,tags:["autodocs"]},s={render:()=>a.jsxs(r,{children:[a.jsx(e,{src:"https://github.com/shadcn.png",alt:"@shadcn"}),a.jsx(t,{children:"CN"})]}),parameters:{docs:{description:{story:"A basic avatar with an image and fallback text."}}}},c={render:()=>a.jsx(r,{children:a.jsx(t,{children:"JD"})}),parameters:{docs:{description:{story:"An avatar that shows only the fallback when no image is provided."}}}},n={render:()=>a.jsxs(r,{children:[a.jsx(e,{src:"https://broken-link.example/image.png",alt:"Broken image"}),a.jsx(t,{children:"BI"})]}),parameters:{docs:{description:{story:"An avatar with a broken image URL that falls back to initials."}}}},o={render:()=>a.jsxs("div",{className:"tw:flex tw:gap-4",children:[a.jsxs(r,{children:[a.jsx(e,{src:"https://github.com/vercel.png",alt:"@vercel"}),a.jsx(t,{children:"VC"})]}),a.jsxs(r,{children:[a.jsx(e,{src:"https://github.com/nextjs.png",alt:"@nextjs"}),a.jsx(t,{children:"NX"})]}),a.jsx(r,{children:a.jsx(t,{children:"AB"})})]}),parameters:{docs:{description:{story:"Multiple avatars showing different states and images."}}}},i={render:F=>a.jsxs(r,{...F,children:[a.jsx(e,{src:"https://github.com/shadcn.png",alt:"@shadcn"}),a.jsx(t,{children:"CN"})]}),parameters:{docs:{description:{story:"An interactive avatar where you can experiment with properties using the controls."}}}};var l,p,d;s.parameters={...s.parameters,docs:{...(l=s.parameters)==null?void 0:l.docs,source:{originalSource:`{
  render: () => <Avatar>
      <AvatarImage src="https://github.com/shadcn.png" alt="@shadcn" />
      <AvatarFallback>CN</AvatarFallback>
    </Avatar>,
  parameters: {
    docs: {
      description: {
        story: 'A basic avatar with an image and fallback text.'
      }
    }
  }
}`,...(d=(p=s.parameters)==null?void 0:p.docs)==null?void 0:d.source}}};var m,h,v;c.parameters={...c.parameters,docs:{...(m=c.parameters)==null?void 0:m.docs,source:{originalSource:`{
  render: () => <Avatar>
      <AvatarFallback>JD</AvatarFallback>
    </Avatar>,
  parameters: {
    docs: {
      description: {
        story: 'An avatar that shows only the fallback when no image is provided.'
      }
    }
  }
}`,...(v=(h=c.parameters)==null?void 0:h.docs)==null?void 0:v.source}}};var g,A,b;n.parameters={...n.parameters,docs:{...(g=n.parameters)==null?void 0:g.docs,source:{originalSource:`{
  render: () => <Avatar>
      <AvatarImage src="https://broken-link.example/image.png" alt="Broken image" />
      <AvatarFallback>BI</AvatarFallback>
    </Avatar>,
  parameters: {
    docs: {
      description: {
        story: 'An avatar with a broken image URL that falls back to initials.'
      }
    }
  }
}`,...(b=(A=n.parameters)==null?void 0:A.docs)==null?void 0:b.source}}};var u,x,k;o.parameters={...o.parameters,docs:{...(u=o.parameters)==null?void 0:u.docs,source:{originalSource:`{
  render: () => <div className="tw:flex tw:gap-4">
      <Avatar>
        <AvatarImage src="https://github.com/vercel.png" alt="@vercel" />
        <AvatarFallback>VC</AvatarFallback>
      </Avatar>
      <Avatar>
        <AvatarImage src="https://github.com/nextjs.png" alt="@nextjs" />
        <AvatarFallback>NX</AvatarFallback>
      </Avatar>
      <Avatar>
        <AvatarFallback>AB</AvatarFallback>
      </Avatar>
    </div>,
  parameters: {
    docs: {
      description: {
        story: 'Multiple avatars showing different states and images.'
      }
    }
  }
}`,...(k=(x=o.parameters)==null?void 0:x.docs)==null?void 0:k.source}}};var j,f,w;i.parameters={...i.parameters,docs:{...(j=i.parameters)==null?void 0:j.docs,source:{originalSource:`{
  render: args => <Avatar {...args}>
      <AvatarImage src="https://github.com/shadcn.png" alt="@shadcn" />
      <AvatarFallback>CN</AvatarFallback>
    </Avatar>,
  parameters: {
    docs: {
      description: {
        story: 'An interactive avatar where you can experiment with properties using the controls.'
      }
    }
  }
}`,...(w=(f=i.parameters)==null?void 0:f.docs)==null?void 0:w.source}}};const L=["Default","WithoutImage","BrokenImage","Different","Interactive"];export{n as BrokenImage,s as Default,o as Different,i as Interactive,c as WithoutImage,L as __namedExportsOrder,J as default};
