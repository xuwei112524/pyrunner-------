import React from 'react';

interface DependencyBadgeProps {
  name: string;
}

const DependencyBadge: React.FC<DependencyBadgeProps> = ({ name }) => {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-900/50 text-purple-200 border border-purple-700/50 mr-2 mb-2">
      {name}
    </span>
  );
};

export default DependencyBadge;
