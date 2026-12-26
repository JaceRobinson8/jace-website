// All resume content lives here. The pages only display it.
// An `interface` is similar to a Python dataclass or TypedDict; `?` marks an optional field.

export interface Link {
  label: string;
  url: string;
}

/** A project within a job, or a loose group of work such as "Other contributions". */
export interface WorkItem {
  title: string;
  highlights: string[];
}

export interface Experience {
  role: string;
  organization: string;
  location?: string;
  dates: string;
  work: WorkItem[];
}

export interface Education {
  qualification: string;
  institution: string;
  year: string;
  details?: string;
}

export interface SkillGroup {
  name: string;
  skills: string[];
}

export interface Publication {
  title: string;
  authors: string;
  venue: string;
  url?: string;
}

export interface Resume {
  name: string;
  headline: string;
  location: string;
  summary: string;
  /** Short points shown on the home page. */
  highlights: string[];
  links: Link[];
  experience: Experience[];
  education: Education[];
  skills: SkillGroup[];
  publications: Publication[];
}

export const resume: Resume = {
  name: 'Jace Robinson',
  headline: 'Lead Solutions Engineer at Tenet3',
  location: 'Dayton, OH, USA',
  summary:
    'Data scientist and Python developer with 8+ years of experience building software tools for complex problems. Proven track record leading technical teams and translating complex problems into production-ready Python systems — from computer vision pipelines and LLM-powered document analysis to Monte Carlo simulations and optimization platforms.',
  highlights: [
    'Team lead for 5 senior computer scientists, using AI to accelerate hardware reverse engineering of drones.',
    'Led technical direction for a $1M+ customer program on trust and assurance of microelectronics.',
    'Designed and implemented a Python-based optimization tool that yielded up to 30% more effective cybersecurity mitigations under a budget constraint.',
  ],
  links: [
    { label: 'GitHub', url: 'https://github.com/JaceRobinson8' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/jace-robinson-2143b5137/' },
  ],
  experience: [
    {
      role: 'Lead Solutions Engineer',
      organization: 'Tenet3',
      location: 'Dayton, OH',
      dates: '2023 – present',
      work: [
        {
          title: 'Using AI to accelerate hardware reverse engineering of drones',
          highlights: [
            'Team lead for 5 senior computer scientists.',
            'Led development of several AI tools: image segmentation (Ultralytics) to automatically identify hardware parts in images with 96% accuracy, locally hosted LLMs for document question-answer and summary service over datasheets in minutes, and created a data enrichment pipeline using DigiKey API.',
          ],
        },
        {
          title: 'Building software for quantitative war game simulations',
          highlights: [
            'Estimate percent chance of mission success in minutes over hundreds of platforms using Monte Carlo simulations over probabilistic graphs.',
            'Mature software product into a Python package, with tests (pytest), CI/CD pipelines (GitLab), and documentation (MkDocs).',
            'Met customer monthly to iterate on tool design and features.',
          ],
        },
        {
          title: 'Modernizing security plans',
          highlights: [
            'Accelerating creation and maintenance of security plans from months down to weeks using digital models.',
            'Designed JSON schema (Pydantic) to standardize storage and delivery of plans.',
            'Developed software to automatically generate documentation from data + template (Jinja). Integrate processing pipeline with MBSE tools Cameo and MeTRA.',
          ],
        },
        {
          title: 'Other',
          highlights: [
            'Lead author on 2 government proposals and support writer on 3 others.',
            'Mentored 3 interns and 2 full-time data scientists.',
            'Led internal company coding tips on computational complexity, how to create effective visualizations, and new user tutorial on the MeTRA API package.',
          ],
        },
      ],
    },
    {
      role: 'Lead Data Scientist',
      organization: 'Tenet3',
      location: 'Dayton, OH',
      dates: '2019 – 2023',
      work: [
        {
          title: 'Creating new methods for evaluating trust and assurance of microelectronics',
          highlights: [
            'Led technical direction for a $1M+ customer program.',
            'Developed anomaly detection system (scikit-learn) and dashboard (Plotly) over gigabytes of fabrication sensor data.',
            'Collaborated with customer IT and OT teams to identify relevant data for analysis.',
            'Aggregated gigabytes of data artifacts from many sources (PDF, JSON, CSV, logs) into a single unified view using Tenet3’s MeTRA product.',
          ],
        },
        {
          title: 'Developing data-driven tools for quantitative risk assessments',
          highlights: [
            'Designed and implemented a Python-based optimization tool (OR-Tools, NumPy) that yielded up to 30% more effective cybersecurity mitigations under a budget constraint.',
            'Applied platform with industry standards of MITRE ATT&CK, CVEs, NIST 800-53, and ISO 9001.',
            'Peer-reviewed work accepted for poster at 2024 Anti-Tamper Conference.',
          ],
        },
        {
          title: 'Automatically identifying overlapping cybersecurity requirements',
          highlights: [
            'Developed tools to identify most similar requirements from millions of possible pairings.',
            'Used pretrained embeddings (SBERT) to identify and cluster (DBSCAN) requirements.',
            'Evaluated performance using Precision and Recall @ k.',
          ],
        },
        {
          title: 'Extracting structured knowledge from documents',
          highlights: [
            'Extracted knowledge with named entity recognition (NER) with pre-trained language models (spaCy).',
            'Providing a user-friendly interface to knowledge based on property graph queries (Gremlin).',
          ],
        },
      ],
    },
    {
      role: 'Research Scientist',
      organization: 'Tenet3',
      location: 'Dayton, OH',
      dates: 'Summer 2018',
      work: [
        {
          title: 'Identifying counterfeit microelectronics',
          highlights: [
            'Trained machine learning classifier (scikit-learn) to detect hardware designs as safe or counterfeit.',
            'Scraped hundreds of examples of counterfeit hardware designs from the web.',
            'Evaluated model using F1 scores.',
          ],
        },
      ],
    },
    {
      role: 'Research Scientist',
      organization: 'Air Force Institute of Technology',
      location: 'Wright-Patterson Air Force Base, OH',
      dates: '2015 – 2017',
      work: [
        {
          title: 'Automated aerial refueling',
          highlights: [
            'Developed original parallel iterative closest point algorithm using k-d trees and Delaunay triangulation on GPU to align two point clouds in under a second (C, C++, CUDA).',
            'Communicated in interdisciplinary environment of physicists, mathematicians, electrical engineers, and computer scientists at undergraduate and graduate levels.',
          ],
        },
      ],
    },
  ],
  skills: [
    { name: 'Languages', skills: ['Python', 'SQL', 'R', 'C/C++', 'JavaScript'] },
    {
      name: 'Data analysis',
      skills: [
        'NumPy',
        'pandas',
        'PySpark',
        'PyTorch',
        'TensorFlow',
        'scikit-learn',
        'polars',
        'NetworkX',
        'transformers',
        'Ultralytics',
        'spaCy',
        'OpenAI API',
        'Gemini',
        'LangChain',
        'OR-Tools',
        'CBC',
      ],
    },
    { name: 'Data visualization', skills: ['Matplotlib', 'Bokeh', 'Plotly'] },
    {
      name: 'Data management',
      skills: ['Postgres', 'SQLite', 'Apache Jena', 'Protégé', 'Gremlin'],
    },
    { name: 'Cloud platforms', skills: ['Amazon Web Services (AWS)', 'S3', 'EC2', 'RDS'] },
    {
      name: 'Other tools',
      skills: [
        'Docker',
        'Kubernetes',
        'git / GitLab / GitHub',
        'uv',
        'Django',
        'Pydantic',
        'CI/CD pipelines',
        'MkDocs',
      ],
    },
  ],
  education: [
    {
      qualification: 'M.S. Computer Science',
      institution: 'Wright State University',
      year: '2018',
      details: 'GPA: 4.0. Focus: AI/ML, network science.',
    },
    {
      qualification: 'B.S. Mathematics, B.S. Computer Science',
      institution: 'Wright State University',
      year: '2016',
      details: 'GPA: 3.98.',
    },
  ],
  publications: [
    {
      title: 'A Model for Seasonal Dynamic Networks',
      authors: 'J. Robinson',
      venue: 'Master’s Thesis, Wright State University, Dayton, OH, April 2018',
      url: 'https://corescholar.libraries.wright.edu/cgi/viewcontent.cgi?article=3061&context=etd_all',
    },
    {
      title: 'Seasonality in Dynamic Stochastic Blockmodels',
      authors: 'J. Robinson and D. Doran',
      venue:
        'Proc. of 4th Workshop on Complex Methods for Data and Web Mining at Intl. Conference on Web Intelligence, Leipzig, Germany, Aug. 2017',
      url: 'https://dl.acm.org/doi/pdf/10.1145/3106426.3109424',
    },
  ],
};
