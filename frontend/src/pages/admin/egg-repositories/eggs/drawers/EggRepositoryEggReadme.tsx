import classNames from 'classnames';
import Markdown, { Components } from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import Title from '@/elements/typography/Title.tsx';
import { markdownComponents } from '@/providers/TranslationProvider.tsx';

const readmeComponents: Components = {
  ...markdownComponents,
  p: ({ children }) => <p>{children}</p>,
  h1: ({ children }) => <Title order={3}>{children}</Title>,
  h2: ({ children }) => <Title order={4}>{children}</Title>,
  h3: ({ children }) => <Title order={5}>{children}</Title>,
  h4: ({ children }) => <Title order={6}>{children}</Title>,
  h5: ({ children }) => <Title order={6}>{children}</Title>,
  h6: ({ children }) => <Title order={6}>{children}</Title>,
};

export default function EggRepositoryEggReadme({ readme }: { readme: string }) {
  return (
    <div
      className={classNames(
        'text-sm leading-relaxed wrap-break-word',
        '[&>*:first-child]:mt-0! [&>*]:my-3',
        '[&_:is(h1,h2,h3,h4,h5,h6)]:mt-6 [&_:is(h1,h2,h3,h4,h5,h6)]:mb-2',
        '[&_ul]:list-disc [&_ol]:list-decimal [&_:is(ul,ol)]:pl-6 [&_li]:my-1',
        '[&_img]:inline-block [&_img]:max-w-full [&_hr]:border-(--mantine-color-default-border)',
        '[&_blockquote]:border-l-2 [&_blockquote]:border-(--mantine-color-default-border) [&_blockquote]:pl-3 [&_blockquote]:text-(--mantine-color-dimmed)',
      )}
    >
      <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitize]} components={readmeComponents}>
        {readme}
      </Markdown>
    </div>
  );
}
