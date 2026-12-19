import { motion } from 'framer-motion';
import { ArrowUpRight, Compass, Github, Layers, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { trackEvent } from '../lib/analytics';
import { safeExternalUrl } from '../lib/utils';
import type { ProjectItem } from '../types';

export function Projects({ projects }: { projects: ProjectItem[] }) {
  return (
    <section
      id="projects"
      className="relative overflow-hidden border-t border-[#C9A45C]/12 bg-[#0D0D0D] px-6 py-28 sm:px-10 md:py-36 lg:px-14"
    >
      <span
        aria-hidden="true"
        className="text-gold-outline-subtle pointer-events-none absolute right-6 top-10 select-none font-serif text-[clamp(7rem,16vw,15rem)] font-light leading-none md:right-14"
      >
        04
      </span>

      <div className="relative z-10 mx-auto max-w-[1320px]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mb-14"
        >
          <div className="mb-5 flex items-center gap-4">
            <span className="h-px w-10 bg-[#C9A45C]" />
            <span className="font-mono text-[11px] uppercase tracking-[0.32em] text-[#C9A45C]">
              Selected Works
            </span>
          </div>
          <h2 className="font-serif text-[clamp(2.4rem,4.4vw,3.9rem)] font-light leading-[1.1] tracking-[0.02em] text-[#F5F0E8]">
            Projects
          </h2>
        </motion.div>

        {projects.length === 0 ? (
          /* Luxury Editorial Empty State — Zero fake projects or fake links */
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden border border-[#C9A45C]/22 bg-[radial-gradient(circle_at_50%_0%,rgba(201,164,92,0.09)_0%,rgba(16,16,15,0.96)_62%)] px-8 py-20 text-center sm:px-14 sm:py-24"
          >
            <span className="pointer-events-none absolute left-4 top-4 h-5 w-5 border-l border-t border-[#C9A45C]/45" />
            <span className="pointer-events-none absolute right-4 top-4 h-5 w-5 border-r border-t border-[#C9A45C]/45" />
            <span className="pointer-events-none absolute bottom-4 left-4 h-5 w-5 border-b border-l border-[#C9A45C]/45" />
            <span className="pointer-events-none absolute bottom-4 right-4 h-5 w-5 border-b border-r border-[#C9A45C]/45" />

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#C9A45C]/35 bg-[#090909]/70">
              <Compass className="h-6 w-6 stroke-[1.4] text-[#C9A45C]" />
            </div>

            <p className="mt-8 font-mono text-[10px] uppercase tracking-[0.34em] text-[#C9A45C]">
              Curation in Progress
            </p>
            <h3 className="mt-4 font-serif text-4xl font-light tracking-[0.03em] text-[#F5F0E8] sm:text-5xl">
              Projects Coming Soon
            </h3>
            <p className="mx-auto mt-5 max-w-xl text-sm font-light leading-[1.85] text-[#929292] sm:text-[15px]">
              Every project published here will represent authentic, completed engineering and data
              science work. New releases will be unveiled directly through this showcase as they
              are built and verified.
            </p>

            <div className="mx-auto mt-10 flex max-w-md items-center justify-center gap-4">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#C9A45C]/35" />
              <span className="font-serif text-sm italic text-[#E8D9B5]/80">
                Crafted with patience &amp; precision
              </span>
              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#C9A45C]/35" />
            </div>

            <div className="mt-8">
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 border border-[#C9A45C]/30 bg-[#090909]/65 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#E8D9B5]/80 transition-colors hover:border-[#C9A45C] hover:text-[#F5F0E8]"
              >
                <Lock className="h-3 w-3 text-[#C9A45C]" />
                Owner Login — Add Project
              </Link>
            </div>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            {projects.map((project, idx) => {
              const github = safeExternalUrl(project.githubUrl);
              const live = safeExternalUrl(project.liveUrl);
              return (
                <motion.article
                  key={project.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.75, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                  className="luxury-card group flex h-full flex-col overflow-hidden"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[#F5F0E8]/8 bg-[#121110]">
                    {project.imageUrl ? (
                      <img
                        src={project.imageUrl}
                        alt={project.title}
                        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_50%_50%,rgba(201,164,92,0.08)_0%,rgba(14,14,13,1)_75%)]">
                        <Layers className="h-10 w-10 stroke-[1.2] text-[#C9A45C]/45" />
                      </div>
                    )}
                    <span className="absolute right-4 top-4 border border-[#C9A45C]/40 bg-[#090909]/85 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.22em] text-[#E8D9B5] backdrop-blur-sm">
                      {project.status}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-7 sm:p-8">
                    <div>
                      <h3 className="font-serif text-3xl font-normal tracking-[0.02em] text-[#F5F0E8] transition-colors group-hover:text-[#E8D9B5]">
                        {project.title}
                      </h3>
                      <p className="mt-3 text-sm font-light leading-[1.8] text-[#B8B2A8]">
                        {project.description}
                      </p>

                      {project.techStack.length > 0 && (
                        <div className="mt-5 flex flex-wrap gap-2">
                          {project.techStack.map((tech) => (
                            <span
                              key={tech}
                              className="border border-[#C9A45C]/20 bg-[#090909]/50 px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-[#E8D9B5]/85"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {(github || live) && (
                      <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-[#F5F0E8]/8 pt-5">
                        {live && (
                          <a
                            href={live}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackEvent('project_click', project.id)}
                            className="inline-flex items-center gap-2 border border-[#C9A45C]/50 bg-[#C9A45C]/10 px-4 py-2 text-[10px] font-medium uppercase tracking-[0.22em] text-[#E8D9B5] transition-all hover:bg-[#C9A45C] hover:text-[#090909]"
                          >
                            Live Demo
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {github && (
                          <a
                            href={github}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackEvent('project_click', project.id)}
                            className="inline-flex items-center gap-2 border border-[#F5F0E8]/15 px-4 py-2 text-[10px] font-medium uppercase tracking-[0.22em] text-[#F5F0E8] transition-colors hover:border-[#C9A45C]/60 hover:text-[#E8D9B5]"
                          >
                            <Github className="h-3.5 w-3.5" />
                            Source Code
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
