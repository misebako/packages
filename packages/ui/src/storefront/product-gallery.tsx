'use client'

import { useEffect, useRef, useState, type ComponentPropsWithoutRef, type FunctionComponent } from 'react'
import { Anchor, AspectRatio, Box, Group, Image, Paper, Stack } from '@mantine/core'
import type { ResellerProductImage } from '@misebako/sdk/schemas'
import { DefaultStoreLink, type StoreLinkComponent, type StoreLinkProps } from '../primitives/link.js'

const DEFAULT_PLACEHOLDER = '/images/product-placeholder.svg'

export type ProductGalleryImage = ResellerProductImage

function StoreImage({
  src,
  placeholderSrc = DEFAULT_PLACEHOLDER,
  onBroken,
  ...props
}: Pick<ComponentPropsWithoutRef<'img'>, 'alt' | 'loading' | 'decoding' | 'fetchPriority' | 'width' | 'height'>
  & Pick<Image.Props, 'w' | 'h' | 'fit' | 'style'>
  & { src: string; placeholderSrc?: string; onBroken?: () => void }) {
  const ref = useRef<HTMLImageElement>(null)
  const onBrokenRef = useRef(onBroken)
  onBrokenRef.current = onBroken
  const [failed, setFailed] = useState<string>()

  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth === 0 && ref.current.getAttribute('src') === src) {
      setFailed(src)
      onBrokenRef.current?.()
    }
  }, [src])

  return (
    <Image
      {...props}
      ref={ref}
      src={failed === src ? placeholderSrc : src}
      fallbackSrc={placeholderSrc}
      onError={() => {
        setFailed(src)
        onBrokenRef.current?.()
      }}
    />
  )
}

export interface ProductCoverProps {
  image?: ProductGalleryImage
  title?: string
  detail?: boolean
  /** Mark above-the-fold card covers as eager + high fetchPriority for LCP discovery. */
  priority?: boolean
  ratio?: number
  placeholderSrc?: string
}

/** Shared product card / thumbnail cover frame with subtle border outline and broken-image fallback. */
export function ProductCover({
  image,
  title = '',
  detail = false,
  priority = false,
  ratio = 16 / 9,
  placeholderSrc = DEFAULT_PLACEHOLDER,
}: ProductCoverProps) {
  const eager = detail || priority
  return (
    <AspectRatio
      ratio={ratio}
      bg="var(--mantine-color-default-hover)"
      className="misebako-media"
    >
      <StoreImage
        src={image ? (detail ? image.url : image.thumbnail || image.url) : placeholderSrc}
        placeholderSrc={placeholderSrc}
        alt={image ? title : ''}
        loading={eager ? 'eager' : 'lazy'}
        decoding={eager ? undefined : 'async'}
        fetchPriority={eager ? 'high' : undefined}
        fit={detail ? 'contain' : 'cover'}
        width={image?.width ?? 640}
        height={image?.height ?? 360}
        w="100%"
        h="100%"
      />
    </AspectRatio>
  )
}

export interface ProductGalleryProps {
  href: string
  title: string
  images: readonly ProductGalleryImage[]
  selected?: string | null
  mediaTitle: string
  viewImageLabel: (index: number) => string
  placeholderSrc?: string
  LinkComponent?: StoreLinkComponent
}

/** Shared product detail gallery matching Misebako's stable aspect-ratio frame and thumbnail strip. */
export function ProductGallery({
  href,
  title,
  images,
  selected,
  mediaTitle,
  viewImageLabel,
  placeholderSrc = DEFAULT_PLACEHOLDER,
  LinkComponent,
}: ProductGalleryProps) {
  const [broken, setBroken] = useState<string>()
  const current = images.find(image => image.id === selected) ?? images[0]
  const isBroken = !!current && broken === current.url
  const width = !current || isBroken ? 640 : current.width
  const height = !current || isBroken ? 360 : current.height
  const ratio = width / height
  const minRatio = images.length && !isBroken ? Math.min(...images.map(image => image.width / image.height)) : ratio
  const stageRatio = Math.min(Math.max(minRatio, 4 / 5), 21 / 9)
  const frameWidth = ratio >= stageRatio ? '100%' : `calc((100% - 2px) * ${ratio / stageRatio} + 2px)`
  const NavLink = (LinkComponent ?? DefaultStoreLink) as FunctionComponent<StoreLinkProps>

  return (
    <Stack gap="xs">
      <Box style={{ display: 'grid', width: '100%' }}>
        <Box aria-hidden style={{ gridArea: '1 / 1', width: '100%', border: '1px solid transparent', pointerEvents: 'none' }}>
          <Box style={{ width: '100%', aspectRatio: String(stageRatio) }} />
        </Box>
        <Paper data-gallery-frame withBorder radius="md" style={{ gridArea: '1 / 1', justifySelf: 'center', alignSelf: 'center', overflow: 'hidden', width: frameWidth }}>
          <Box className="misebako-media" style={{ width: '100%', aspectRatio: `${width} / ${height}` }}>
            <StoreImage
              key={current?.url ?? placeholderSrc}
              src={current ? current.url : placeholderSrc}
              placeholderSrc={placeholderSrc}
              alt={current ? title : ''}
              loading="eager"
              fetchPriority="high"
              fit="contain"
              width={width}
              height={height}
              w="100%"
              h="100%"
              style={{ display: 'block' }}
              onBroken={current ? () => setBroken(current.url) : undefined}
            />
          </Box>
        </Paper>
      </Box>

      {images.length > 1 && (
        <Group component="nav" aria-label={mediaTitle} gap="xs">
          {images.map((image, index) => {
            const thumbHref = `${href}${index ? `${href.includes('?') ? '&' : '?'}image=${encodeURIComponent(image.id)}` : ''}`
            const active = current ? image.id === current.id : index === 0
            return (
              <Anchor
                key={image.id}
                component={NavLink}
                scroll={false}
                prefetch={false}
                href={thumbHref}
                aria-current={active ? 'page' : undefined}
                aria-label={viewImageLabel(index + 1)}
              >
                <Box
                  p={2}
                  bdrs="md"
                  style={{
                    border: `2px solid ${
                      active
                        ? 'var(--misebako-focus-border, var(--mantine-primary-color-filled))'
                        : 'var(--mantine-color-default-border)'
                    }`,
                  }}
                >
                  <Box className="misebako-media" style={{ borderRadius: 4, overflow: 'hidden' }}>
                    <StoreImage
                      src={image.thumbnail || image.url}
                      placeholderSrc={placeholderSrc}
                      loading="lazy"
                      decoding="async"
                      w={60}
                      h={40}
                      fit="cover"
                      alt=""
                      style={{ display: 'block' }}
                    />
                  </Box>
                </Box>
              </Anchor>
            )
          })}
        </Group>
      )}
    </Stack>
  )
}
