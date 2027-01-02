import React from 'react';

/** Round profile picture shared by the rail and the opened panel. */
export default function ProfileAvatar({ member }) {
  return (
    <span
      className="side-nav-avatar"
      style={member?.avatar ? undefined : { backgroundColor: member?.color || '#2563eb' }}
    >
      {member?.avatar
        ? <img src={member.avatar} alt="" />
        : member?.name?.charAt(0) || 'F'}
    </span>
  );
}
