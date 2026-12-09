import * as React from 'react'
import { ImagePlus, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { getSupabaseBrowserClient } from '@/lib/supabase'

type RoomImage = { id: string; storage_path: string; caption: string | null; sort_order: number }

export function RoomPhotoManager({ roomId }: { roomId: string }) {
  const [images, setImages] = React.useState<RoomImage[]>([])
  const [loading, setLoading] = React.useState(true)
  const [uploading, setUploading] = React.useState(false)
  const [deleting, setDeleting] = React.useState<string | null>(null)
  const inputId = React.useId()

  const load = React.useCallback(async () => {
    const { data, error } = await getSupabaseBrowserClient()
      .from('room_images')
      .select('id, storage_path, caption, sort_order')
      .eq('room_id', roomId)
      .order('sort_order')
      .order('created_at')
    if (error) {
      toast.error(`Gagal memuat foto: ${error.message}`)
    } else {
      setImages((data ?? []) as RoomImage[])
    }
    setLoading(false)
  }, [roomId])

  React.useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void load() })
    return () => { active = false }
  }, [load])

  const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (!files.length) return
    const invalid = files.find((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)
    if (invalid) {
      toast.error('Gunakan JPG, PNG, atau WebP dengan ukuran maksimal 5 MB per foto.')
      return
    }

    setUploading(true)
    const client = getSupabaseBrowserClient()
    const { data: authData, error: authError } = await client.auth.getUser()
    if (authError || !authData.user) {
      toast.error('Sesi login tidak ditemukan. Silakan masuk kembali.')
      setUploading(false)
      return
    }
    let uploaded = 0
    try {
      for (const file of files) {
        const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
        const path = `${roomId}/${crypto.randomUUID()}.${extension}`
        const { error: uploadError } = await client.storage.from('room-photos').upload(path, file, {
          contentType: file.type,
          upsert: false,
        })
        if (uploadError) throw uploadError

        const { error: rowError } = await client.from('room_images').insert({
          room_id: roomId,
          storage_path: path,
          sort_order: images.length + uploaded,
          created_by: authData.user.id,
        })
        if (rowError) {
          await client.storage.from('room-photos').remove([path])
          throw rowError
        }
        uploaded += 1
      }
      toast.success(`${uploaded} foto berhasil diunggah.`)
      await load()
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Gagal mengunggah foto kamar.')
      await load()
    } finally {
      setUploading(false)
    }
  }

  const remove = async (photo: RoomImage) => {
    if (!window.confirm('Hapus foto kamar ini?')) return
    setDeleting(photo.id)
    const client = getSupabaseBrowserClient()
    const { error: rowError } = await client.from('room_images').delete().eq('id', photo.id)
    if (rowError) {
      toast.error(`Gagal menghapus foto: ${rowError.message}`)
      setDeleting(null)
      return
    }
    const { error: storageError } = await client.storage.from('room-photos').remove([photo.storage_path])
    if (storageError) toast.error(`Data foto dihapus, tetapi file perlu dibersihkan: ${storageError.message}`)
    else toast.success('Foto berhasil dihapus.')
    setDeleting(null)
    await load()
  }

  const client = getSupabaseBrowserClient()
  return (
    <section className="flex flex-col gap-3 rounded-xl border p-3">
      <div>
        <h3 className="text-sm font-bold">Foto kamar</h3>
        <p className="text-xs text-muted-foreground">Unggah beberapa foto agar calon tamu dapat melihat kondisi kamar. JPG, PNG, WebP · maks. 5 MB/foto.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {images.map((photo) => {
          const { data } = client.storage.from('room-photos').getPublicUrl(photo.storage_path)
          return (
            <div key={photo.id} className="relative overflow-hidden rounded-lg border">
              <img src={data.publicUrl} alt={photo.caption || 'Foto kamar'} className="aspect-[4/3] w-full object-cover" />
              <Button type="button" variant="destructive" size="icon" className="absolute right-1 top-1 size-8" onClick={() => void remove(photo)} disabled={deleting === photo.id} aria-label="Hapus foto">
                {deleting === photo.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              </Button>
            </div>
          )
        })}
      </div>
      {loading && <p className="text-xs text-muted-foreground">Memuat foto…</p>}
      {!loading && images.length === 0 && <p className="text-xs text-muted-foreground">Belum ada foto untuk kamar ini.</p>}
      <div>
        <input id={inputId} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(event) => void upload(event)} disabled={uploading} />
        <Button type="button" variant="outline" size="sm" asChild={false} disabled={uploading} onClick={() => document.getElementById(inputId)?.click()}>
          {uploading ? <Loader2 className="animate-spin" /> : <ImagePlus />} {uploading ? 'Mengunggah…' : 'Unggah Foto'}
        </Button>
      </div>
    </section>
  )
}
