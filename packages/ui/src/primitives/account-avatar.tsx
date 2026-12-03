'use client'

import { useState } from 'react'
import { Avatar } from '@mantine/core'

export interface AccountAvatarProfile {
  initial: string
  hue: number
  hash: string
}

export interface AccountAvatarProps {
  profile: AccountAvatarProfile
  size: number
}

export function AccountAvatar({ profile, size }: AccountAvatarProps) {
  const [failedHash, setFailedHash] = useState<string>()
  return (
    <Avatar
      component="span"
      key={profile.hash}
      size={size}
      radius="xl"
      alt=""
      aria-hidden="true"
      src={failedHash === profile.hash ? null : `https://www.gravatar.com/avatar/${profile.hash}?s=128&d=identicon&r=g`}
      imageProps={{
        referrerPolicy: 'no-referrer',
        crossOrigin: 'anonymous',
        ref: image => {
          if (image?.complete && image.naturalWidth === 0) setFailedHash(profile.hash)
        },
        onError: () => setFailedHash(profile.hash),
      }}
      styles={{
        placeholder: {
          backgroundColor: `hsl(${profile.hue} 45% 30%)`,
          color: 'white',
          fontSize: Math.round(size * 0.45),
        },
      }}
    >
      {profile.initial}
    </Avatar>
  )
}
