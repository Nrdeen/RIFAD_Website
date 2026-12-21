import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../../../lib/api';
import { useDebouncedValue } from '../../AdminShared';
import { formatNewsletterAdminError } from './newsletterAdminErrors';

export function useNewsletterAdminData(isEn: boolean) {
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [activeCount, setActiveCount] = useState(0);

  const [subscribers, setSubscribers] = useState<Array<Record<string, unknown>>>([]);
  const [subTotal, setSubTotal] = useState(0);
  const [subOffset, setSubOffset] = useState(0);
  const [subQ, setSubQ] = useState('');
  const [subStatus, setSubStatus] = useState('all');
  const debouncedSubQ = useDebouncedValue(subQ, 300);

  const [campaigns, setCampaigns] = useState<Array<Record<string, unknown>>>([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [templates, setTemplates] = useState<Array<Record<string, unknown>>>([]);
  const [deliveries, setDeliveries] = useState<Array<Record<string, unknown>>>([]);

  const loadGen = useRef(0);
  const subGen = useRef(0);
  const mounted = useRef(true);
  const hasLoadedOnce = useRef(false);
  const isEnRef = useRef(isEn);
  isEnRef.current = isEn;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      loadGen.current += 1;
      subGen.current += 1;
    };
  }, []);

  const loadSubscribers = useCallback(async () => {
    const gen = ++subGen.current;
    try {
      const page = await api.getAdminNewsletterSubscribers({
        status: subStatus,
        q: debouncedSubQ || undefined,
        limit: 25,
        offset: subOffset,
      });
      if (!mounted.current || gen !== subGen.current) return;
      setSubscribers(page.subscribers);
      setSubTotal(page.totalCount);
    } catch (err) {
      if (!mounted.current || gen !== subGen.current) return;
      setError(formatNewsletterAdminError(err, isEnRef.current));
    }
  }, [debouncedSubQ, subOffset, subStatus]);

  const refreshCore = useCallback(async () => {
    const gen = ++loadGen.current;
    setRefreshing(true);
    if (!hasLoadedOnce.current) setInitialLoading(true);
    setError('');
    try {
      const [ov, camp, tpl, del, recip] = await Promise.all([
        api.getAdminNewsletterOverview(),
        api.getAdminNewsletterCampaigns(),
        api.getAdminNewsletterTemplates(),
        api.getAdminNewsletterDeliveries(80),
        api.getAdminNewsletterActiveRecipientCount(),
      ]);
      if (!mounted.current || gen !== loadGen.current) return;
      setOverview(ov.overview);
      setCampaigns(camp.campaigns);
      setTemplates(tpl.templates);
      setDeliveries(del.deliveries);
      setActiveCount(recip.activeCount);
      setSelectedCampaignId((prev) => {
        if (prev && camp.campaigns.some((c) => String(c.id) === prev)) return prev;
        return camp.campaigns[0] ? String(camp.campaigns[0].id) : null;
      });
      hasLoadedOnce.current = true;
    } catch (err) {
      if (!mounted.current || gen !== loadGen.current) return;
      setError(formatNewsletterAdminError(err, isEnRef.current));
    } finally {
      if (mounted.current && gen === loadGen.current) {
        setInitialLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await refreshCore();
    await loadSubscribers();
  }, [loadSubscribers, refreshCore]);

  useEffect(() => {
    void refreshCore();
  }, [refreshCore]);

  useEffect(() => {
    if (initialLoading) return;
    void loadSubscribers();
  }, [debouncedSubQ, subOffset, subStatus, initialLoading, loadSubscribers]);

  const reloadCampaigns = useCallback(async () => {
    try {
      const camp = await api.getAdminNewsletterCampaigns();
      if (!mounted.current) return;
      setCampaigns(camp.campaigns);
    } catch (err) {
      setError(formatNewsletterAdminError(err, isEnRef.current));
    }
  }, []);

  const reloadTemplates = useCallback(async () => {
    try {
      const tpl = await api.getAdminNewsletterTemplates();
      if (!mounted.current) return;
      setTemplates(tpl.templates);
    } catch (err) {
      setError(formatNewsletterAdminError(err, isEnRef.current));
    }
  }, []);

  return {
    initialLoading,
    refreshing,
    error,
    setError,
    overview,
    activeCount,
    subscribers,
    subTotal,
    subOffset,
    setSubOffset,
    subQ,
    setSubQ,
    subStatus,
    setSubStatus,
    campaigns,
    selectedCampaignId,
    setSelectedCampaignId,
    templates,
    deliveries,
    refreshAll,
    reloadCampaigns,
    reloadTemplates,
  };
}