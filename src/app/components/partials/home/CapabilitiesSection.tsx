import CapabilitiesAccordion, { type Capability } from './CapabilitiesAccordion';

/* Same horizontal padding as the accordion rows, so the header and the capability
   titles share one left edge. Kept here as a literal: a server component cannot
   read a string exported from the client accordion module. */
const CAPABILITY_PX = 'px-5 sm:px-6 lg:px-8';

const capabilities: Capability[] = [
  {
    title: 'AI Strategy & Transformation',
    description:
      'Transform your organization into an AI-native enterprise. We connect business strategy, technology and artificial intelligence to create measurable value, accelerate innovation and establish a sustainable foundation for enterprise AI adoption.',
    items: ['AI readiness and strategy', 'Enterprise AI adoption', 'AI architecture and implementation'],
  },
  {
    title: 'Generative AI',
    description:
      'Unlock the potential of generative AI across your organization. We design and develop enterprise-grade AI solutions that connect advanced AI models, business knowledge and everyday workflows, enabling teams to work smarter and more effectively.',
    items: [
      'Enterprise copilots and AI assistants',
      'Retrieval-augmented generation (RAG)',
      'Multimodal AI solutions',
      'Enterprise knowledge assistants',
    ],
  },
  {
    title: 'Agentic AI',
    description:
      'Move beyond traditional AI assistants towards intelligent agents that understand business context, reason, collaborate and execute complex workflows. We build agentic systems that integrate securely with existing enterprise applications and business operations.',
    items: [
      'Autonomous AI agents',
      'Multi-agent orchestration',
      'Agentic business workflows',
      'Human oversight and AI governance',
    ],
  },
  {
    title: 'Enterprise Intelligence',
    description:
      'Transform fragmented enterprise data into connected knowledge and actionable intelligence. We enable organizations to unlock the value of their information through intelligent search, contextual understanding and AI-powered decision-making.',
    items: ['Enterprise knowledge platforms', 'Semantic and vector search', 'Data integration', 'Intelligent decision support'],
  },
  {
    title: 'AI-Native Engineering',
    description:
      'Design and engineer modern enterprise applications, scalable SaaS platforms and digital products with artificial intelligence embedded directly into their architecture.',
    items: [
      'AI-native SaaS platforms',
      'Enterprise software development',
      'Application modernization',
      'Enterprise system integrations',
    ],
  },
  {
    title: 'Intelligent Automation',
    description:
      'Reimagine traditional business operations through intelligent automation. We connect artificial intelligence, enterprise applications and business workflows to reduce manual work and improve operational efficiency.',
    items: [
      'Intelligent document processing',
      'Business workflow automation',
      'Digital payment automation',
      'Enterprise process optimization',
    ],
  },
  {
    title: 'Cloud Engineering',
    description:
      'Build secure, resilient and scalable cloud foundations for modern enterprise applications and artificial intelligence workloads. We help organizations modernize their infrastructure and operate efficiently in the cloud.',
    items: ['Microsoft Azure', 'Cloud-native architecture', 'Kubernetes and containerization', 'Infrastructure as Code'],
  },
  {
    title: 'DevOps & Managed Services',
    description:
      'Accelerate innovation through intelligent engineering practices, reliable infrastructure and continuous platform optimization. We enable organizations to deliver software faster while maintaining security, reliability and operational excellence.',
    items: ['CI/CD automation', 'Agentic DevOps', 'Platform observability', 'Managed cloud operations'],
  },
];

/* "Our Capabilities" — stacked accordion. Typography follows "What We Offer". */
export default function CapabilitiesSection() {
  return (
    <section aria-labelledby="capabilities-heading" className="font-switzer bg-white">
      <div className="mx-auto w-full max-w-[1200px] px-3 pb-12 pt-18 sm:px-5 sm:pb-16 sm:pt-24 lg:pb-24 lg:pt-36 xl:px-0">
        <div className={`mb-8 sm:mb-10 lg:mb-12 ${CAPABILITY_PX}`}>
          <p
            className="m-0 uppercase text-[#667085]"
            style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.3em', marginBottom: 12 }}
          >
            Our Capabilities
          </p>
          <h2
            id="capabilities-heading"
            className="m-0 text-[24px] text-[#101828] sm:text-[30px] lg:text-[38px]"
            style={{ fontWeight: 700, lineHeight: 1.1 }}
          >
            Engineering the intelligent enterprise.
          </h2>
          <p className="m-0 mt-4 text-[16px] font-normal leading-[1.55] text-[#475467] sm:text-[18px]">
            From AI strategy to intelligent execution.
          </p>
        </div>

        <CapabilitiesAccordion capabilities={capabilities} />
      </div>
    </section>
  );
}
