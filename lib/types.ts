export type Job = {
  title: string;
  company: string;
  location: string;
  remote_policy: 'remote' | 'hybrid' | 'onsite' | 'unspecified';
  salary: string | null;
  tags: string[];
  url: string;
  posted_at: string | null;
  source: string;
};
