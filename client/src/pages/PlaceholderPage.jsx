import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { PinIcon, SearchIcon } from '../components/Icons.jsx';
import './LandingPage.css';

const PAGE_COPY = {
  lost: {
    title: 'Report a lost item',
    lead: 'This route is ready for the Phase 2 lost item submission form.',
    emptyTitle: 'Lost item reporting opens next',
    emptyDescription:
      'Once MongoDB Atlas, authentication, and Cloudinary are approved and connected, you will be able to post descriptions, locations, and reference photos here.',
    icon: <SearchIcon size={24} />,
  },
  found: {
    title: 'Report a found item',
    lead: 'This route is ready for the Phase 2 found item submission form.',
    emptyTitle: 'Found item reporting opens next',
    emptyDescription:
      'Once database schemas and Gemini matching are enabled, items submitted here will automatically be compared against active lost reports.',
    icon: <PinIcon size={24} />,
  },
};

export default function PlaceholderPage({ type = 'lost' }) {
  const content = PAGE_COPY[type] || PAGE_COPY.lost;

  return (
    <section className="subpage">
      <div className="container">
        <div className="subpage__header">
          <h1 className="subpage__title">{content.title}</h1>
          <p className="subpage__lead">{content.lead}</p>
        </div>

        <EmptyState
          icon={content.icon}
          title={content.emptyTitle}
          description={content.emptyDescription}
          actions={
            <>
              <Button to="/" variant="primary">
                Back to home
              </Button>
              <Button
                to={type === 'lost' ? '/found' : '/lost'}
                variant="outline"
              >
                {type === 'lost' ? 'View found item route' : 'View lost item route'}
              </Button>
            </>
          }
        />
      </div>
    </section>
  );
}
