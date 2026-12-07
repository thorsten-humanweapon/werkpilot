import { useQuery } from '@tanstack/react-query';
import { supabase } from './supabase';
import { useAuth } from './auth';

export function useProfile() {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: ['profile', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', userId!).single();
      if (error) throw error;
      const [{ data: workspace }, { data: groups }] = await Promise.all([
        supabase.from('workspaces').select('id, name').eq('id', profile.workspace_id).single(),
        supabase.from('user_group_members').select('user_groups(name)').eq('user_id', userId!),
      ]);
      return {
        profile,
        workspace,
        groups: (groups ?? []).map((g: { user_groups: { name: string } | null }) => g.user_groups?.name).filter(Boolean) as string[],
      };
    },
  });
}
