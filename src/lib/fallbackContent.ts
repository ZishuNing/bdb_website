import type { SiteContent } from '../../shared/schema';

export const DEFAULT_SITE_CONTENT: SiteContent = {
  siteTitle: 'bracketdotbracket',
  serverSignature: 'Apache/1.1.34 Server at bracketdotbracket Port 80',
  pages: [
    {
      slug: 'index',
      dirName: 'bracketdotbracket/',
      title: 'Index',
      updatedAt: '2026-12-25T11:30:00.000Z',
      sizeKo: 5,
      html: '<p><strong>bracketdotbracket</strong> is an independent creative collective founded by Zirongtai Li, Zishu Ning, and Zhilin Li.</p><p>Select a directory on the left to browse the archive.</p>',
    },
    {
      slug: 'about',
      dirName: 'about/',
      title: 'About',
      updatedAt: '2026-12-25T11:30:00.000Z',
      sizeKo: 8,
      html: '<p><strong>bracketdotbracket</strong></p><p>An independent practice and visual archive by:</p><ul><li><p>Zirongtai Li</p></li><li><p>Zishu Ning</p></li><li><p>Zhilin Li</p></li></ul><p>Working across moving image, visual systems, sound, and experimental media.</p>',
    },
    {
      slug: 'project',
      dirName: 'project/',
      title: 'Project',
      updatedAt: '2026-12-25T11:30:00.000Z',
      sizeKo: 14,
      html: '<p><strong>01 / 白肉 greyish-white-flesh-2026-11-28</strong></p><div data-youtube-video=""><iframe width="640" height="360" allowfullscreen="true" autoplay="false" disablekbcontrols="false" enableiframeapi="false" endtime="0" ivloadpolicy="0" loop="false" modestbranding="false" origin="" playlist="" rel="1" src="https://www.youtube.com/embed/LJowsym5ckI?start=7" start="7"></iframe></div><p><em>Moving image · 2026 · bracketdotbracket</em></p><p><a target="_blank" rel="noopener noreferrer nofollow" href="https://www.youtube.com/watch?v=LJowsym5ckI&amp;t=7s">Watch on YouTube ↗</a></p>',
    },
    {
      slug: 'contact',
      dirName: 'contact/',
      title: 'Contact',
      updatedAt: '2026-12-25T11:30:00.000Z',
      sizeKo: 4,
      html: '<p><strong>Contact</strong></p><p>Instagram: <a target="_blank" rel="noopener noreferrer nofollow" href="https://www.instagram.com/bracketdotbracket/">@bracketdotbracket</a></p><p>Members: Zirongtai Li · Zishu Ning · Zhilin Li</p><p>For collaborations, exhibitions, and archive inquiries, reach out via Instagram DM.</p>',
    },
  ],
};
