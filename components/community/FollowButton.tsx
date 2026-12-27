'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

export default function FollowButton({ targetId }: { targetId: string | null }) {
  const [me, setMe] = useState<string | null>(null);
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!targetId) return;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setMe(user.id);
      const { data } = await supabase.from('community_follows').select('id')
        .eq('follower_id', user.id).eq('following_id', targetId).maybeSingle();
      setFollowing(!!data);
    })();
  }, [targetId]);
  if (!targetId || !me || me === targetId) return null;
  async function toggle() {
    if (busy || !me || !targetId) return;
    setBusy(true);
    if (following) {
      await supabase.from('community_follows').delete().eq('follower_id', me).eq('following_id', targetId);
      setFollowing(false);
    } else {
      const { error } = await supabase.from('community_follows').insert({ follower_id: me, following_id: targetId });
      if (!error) {
        setFollowing(true);
        const { data: profile } = await supabase.from('profiles').select('full_name, username, avatar_url').eq('id', me).single();
        await supabase.from('community_notifications').insert({
          user_id: targetId, sender_id: me, type: 'follow', post_id: null,
          sender_name: profile?.full_name || profile?.username || 'Remote worker',
          sender_avatar: profile?.avatar_url || null,
        });
      }
    }
    setBusy(false);
  }
  return (
    <button onClick={toggle} disabled={busy} className={following ? 'hs-link' : 'hs-btn-green'}
      style={following ? { background: 'none', border: '1px solid #dddddd', borderRadius: 4, padding: '2px 10px', fontSize: 13, fontFamily: 'inherit', cursor: 'pointer' } : { padding: '2px 12px', fontSize: 13 }}>
      {following ? 'Following' : 'Follow'}
    </button>
  );
}
