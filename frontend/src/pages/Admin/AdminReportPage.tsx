import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../../utils/api';

type ReportFilterType = 'string' | 'boolean' | 'dateRange';
type ModuleKey = 'users' | 'consultant' | 'marketplace' | 'jobs' | 'forum' | 'others';
type ReportSortOption = 'latest' | 'oldest' | 'alphabetical';

interface ReportFilterOption {
  label: string;
  value: string | boolean;
}

interface ReportFilterDefinition {
  key: string;
  label: string;
  type: ReportFilterType;
  fieldPath?: string;
  collections: string[];
  options?: ReportFilterOption[];
  dynamic?: boolean;
  optionsLoaded?: boolean;
}

interface AppliedReportFilter {
  key: string;
  label: string;
  type: ReportFilterType;
  fieldPath?: string;
  values?: Array<string | boolean>;
  from?: string;
  to?: string;
}

interface ReportCollectionInfo {
  value: string;
  label: string;
  module: string;
}

interface ReportResult {
  id: string;
  type: string;
  module: string;
  matchedField: string;
  relevanceScore: number;
  score: number;
  title: string;
  subtitle: string;
  summary: string;
  primaryDate: string | null;
  purchaseAmount: number;
  activityCount: number;
  data: Record<string, unknown>;
}

interface ReportDetailField {
  label: string;
  value: string | number | boolean | null;
}

interface ReportDetailColumn {
  key: string;
  label: string;
}

interface ReportDetailSection {
  key: string;
  title: string;
  type: 'fields' | 'table';
  description?: string;
  fields?: ReportDetailField[];
  columns?: ReportDetailColumn[];
  rows?: Array<Record<string, string | number | boolean | null>>;
}

interface ReportDetailResponse {
  documentId: string;
  type: string;
  module: string;
  title: string;
  subtitle: string;
  status: string;
  primaryDate: string | null;
  overview: ReportDetailField[];
  sections: ReportDetailSection[];
}

interface ResultTableColumn {
  key: string;
  label: string;
  render: (result: ReportResult) => React.ReactNode;
}

interface ReportMetaResponse {
  filters: ReportFilterDefinition[];
  collections: ReportCollectionInfo[];
  sortOptions: Array<{ value: ReportSortOption; label: string }>;
}

type ModerationActionKey = 'warn' | 'suspend' | 'ban' | 'disable' | 'enable' | 'delete' | 'delete-comment';

interface ModerationActionOption {
  key: ModerationActionKey;
  label: string;
  tone: 'neutral' | 'warning' | 'danger';
}

const moduleTabs: Array<{ key: ModuleKey; label: string }> = [
  { key: 'users', label: 'Users' },
  { key: 'consultant', label: 'Consultant' },
  { key: 'marketplace', label: 'Marketplace' },
  { key: 'jobs', label: 'Job Portal' },
  { key: 'forum', label: 'Forum' },
  { key: 'others', label: 'Others' },
];

const formatDate = (value: string | null) => {
  if (!value) return 'N/A';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'N/A';

  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const looksLikeIsoDate = (value: string) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value);

const humanize = (value: string) => (
  value
    .replace(/\./g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase())
);

const joinValues = (value: unknown) => {
  if (Array.isArray(value)) {
    return value.map((entry) => String(entry)).join(', ');
  }

  if (typeof value === 'string') {
    return value;
  }

  return '';
};

const getUserStatusFromData = (data: Record<string, unknown>) => {
  if (data.isActive === false) return 'Banned';

  const suspendedUntil = typeof data.suspendedUntil === 'string' ? new Date(data.suspendedUntil) : null;
  if (suspendedUntil && !Number.isNaN(suspendedUntil.getTime()) && suspendedUntil > new Date()) {
    return 'Suspended';
  }

  return 'Active';
};

const getResultStatus = (result: ReportResult) => {
  if (result.type === 'users') {
    return getUserStatusFromData(result.data);
  }

  const normalizedStatus = String(result.data.status || '').trim().toLowerCase();
  if (result.data.isDeleted === true || normalizedStatus === 'deleted') return 'Deleted';
  if (result.data.isDisabled === true || normalizedStatus === 'disabled') return 'Disabled';

  const directStatus = [
    result.data.meetingStatus,
    result.data.status,
    result.data.orderStatus,
    result.data.paymentStatus,
  ].find((value) => value !== null && value !== undefined && String(value).trim() !== '');

  if (directStatus !== undefined) {
    return humanize(String(directStatus));
  }

  return 'Record';
};

const getResultDocumentId = (result: ReportResult) => {
  const rawId = result.data._id;
  return typeof rawId === 'string' ? rawId : String(rawId || '');
};

const formatPopupValue = (value: string | number | boolean | null) => {
  if (value === null || value === undefined || value === '') return 'N/A';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' && looksLikeIsoDate(value)) return formatDate(value);
  return String(value);
};

const getOverviewValue = (detail: ReportDetailResponse | null, label: string) => (
  detail?.overview.find((entry) => entry.label === label)?.value ?? null
);

const getAvailableModerationActions = (
  result: ReportResult | null,
  detail: ReportDetailResponse | null,
): ModerationActionOption[] => {
  if (!result || !detail) return [];

  const status = String(detail.status || '').trim().toLowerCase();

  if (result.type === 'users') {
    const warningCount = Number(getOverviewValue(detail, 'Warnings') || 0);
    if (status === 'banned') {
      return [];
    }

    return [
      ...(warningCount < 5 ? [{ key: 'warn' as const, label: 'Add Warning', tone: 'warning' as const }] : []),
      ...(status !== 'suspended' ? [{ key: 'suspend' as const, label: 'Suspend 3 Days', tone: 'warning' as const }] : []),
      { key: 'ban' as const, label: 'Permanent Ban', tone: 'danger' as const },
    ];
  }

  if (result.type === 'expertpackages' || result.type === 'products' || result.type === 'jobs' || result.type === 'forumposts') {
    if (status === 'deleted') {
      return [];
    }

    if (status === 'disabled') {
      return [
        { key: 'enable' as const, label: 'Enable', tone: 'neutral' as const },
        { key: 'delete' as const, label: 'Delete', tone: 'danger' as const },
      ];
    }

    return [
      { key: 'disable' as const, label: 'Disable', tone: 'warning' as const },
      { key: 'delete' as const, label: 'Delete', tone: 'danger' as const },
    ];
  }

  return [];
};

const getResultTableColumns = (moduleKey: ModuleKey): ResultTableColumn[] => {
  if (moduleKey === 'users') {
    return [
      { key: 'name', label: 'Name', render: (result) => result.title },
      { key: 'email', label: 'Email', render: (result) => String(result.data.email || result.subtitle || 'N/A') },
      { key: 'phone', label: 'Phone', render: (result) => String(result.data.phone || 'N/A') },
      { key: 'roles', label: 'Roles', render: (result) => joinValues(result.data.roles) || String(result.data.role || 'N/A') },
      { key: 'status', label: 'Status', render: (result) => getResultStatus(result) },
      { key: 'createdAt', label: 'Created', render: (result) => formatDate(result.primaryDate) },
    ];
  }

  if (moduleKey === 'consultant') {
    return [
      { key: 'record', label: 'Record', render: (result) => result.title },
      { key: 'recordType', label: 'Type', render: (result) => humanize(result.type) },
      { key: 'owner', label: 'Expert / User', render: (result) => result.subtitle || String(result.data.expertName || result.data.buyerEmail || 'N/A') },
      { key: 'status', label: 'Status', render: (result) => getResultStatus(result) },
      { key: 'date', label: 'Date', render: (result) => formatDate(result.primaryDate) },
    ];
  }

  if (moduleKey === 'marketplace') {
    return [
      { key: 'record', label: 'Record', render: (result) => result.title },
      { key: 'recordType', label: 'Type', render: (result) => result.type === 'products' ? String(result.data.type || 'Product') : humanize(result.type) },
      { key: 'meta', label: 'Category / Ref', render: (result) => String(result.data.category || result.data.orderId || result.data.transactionId || result.data.paymentMethod || 'N/A') },
      { key: 'status', label: 'Status', render: (result) => getResultStatus(result) },
      { key: 'date', label: 'Date', render: (result) => formatDate(result.primaryDate) },
    ];
  }

  if (moduleKey === 'jobs') {
    return [
      { key: 'title', label: 'Title', render: (result) => result.title },
      { key: 'category', label: 'Category', render: (result) => joinValues(result.data.category) || 'N/A' },
      { key: 'recordType', label: 'Type', render: (result) => humanize(result.type) },
      { key: 'status', label: 'Status', render: (result) => getResultStatus(result) },
      { key: 'date', label: 'Date', render: (result) => formatDate(result.primaryDate) },
    ];
  }

  if (moduleKey === 'others') {
    return [
      { key: 'type', label: 'Type', render: (result) => humanize(result.type) },
      { key: 'title', label: 'Title', render: (result) => result.title },
      { key: 'subtitle', label: 'Key Info', render: (result) => result.subtitle || 'N/A' },
      { key: 'status', label: 'Status', render: (result) => getResultStatus(result) },
      { key: 'date', label: 'Date', render: (result) => formatDate(result.primaryDate) },
    ];
  }

  return [
    { key: 'title', label: 'Title', render: (result) => result.title },
    { key: 'recordType', label: 'Type', render: (result) => humanize(result.type) },
    { key: 'meta', label: 'Author / Issue', render: (result) => result.subtitle || String(result.data.issueType || 'N/A') },
    { key: 'status', label: 'Status', render: (result) => getResultStatus(result) },
    { key: 'date', label: 'Date', render: (result) => formatDate(result.primaryDate) },
  ];
};

const buildScopedFilterKey = (filterKey: string, collectionNames: string[]) => (
  `${filterKey}::${collectionNames.slice().sort().join('|')}`
);

const getModuleDateLabel = (moduleKey: ModuleKey) => {
  if (moduleKey === 'users') {
    return 'Account Created Date';
  }

  if (moduleKey === 'consultant') {
    return 'Consultant Activity Date';
  }

  if (moduleKey === 'marketplace') {
    return 'Marketplace Activity Date';
  }

  if (moduleKey === 'jobs') {
    return 'Job Activity Date';
  }

  if (moduleKey === 'others') {
    return 'Record Date';
  }

  return 'Forum Activity Date';
};

const getDisplayFilterLabel = (filter: ReportFilterDefinition, moduleKey: ModuleKey) => {
  if (filter.key === '__primaryDate') {
    return getModuleDateLabel(moduleKey);
  }

  return filter.label;
};

const resolveModuleCollections = (moduleKey: ModuleKey, collections: ReportCollectionInfo[]) => {
  if (moduleKey === 'users') {
    return collections.filter((collection) => collection.value === 'users');
  }

  if (moduleKey === 'consultant') {
    return collections.filter((collection) => collection.module === 'Consultation');
  }

  if (moduleKey === 'marketplace') {
    return collections.filter((collection) => collection.module === 'Marketplace');
  }

  if (moduleKey === 'jobs') {
    return collections.filter((collection) => collection.module === 'Jobs');
  }

  if (moduleKey === 'forum') {
    const forumCollections = collections.filter((collection) => collection.value.toLowerCase().includes('forum'));
    return forumCollections.length > 0
      ? forumCollections
      : collections.filter((collection) => collection.module === 'Community');
  }

  return collections;
};

const getSearchPlaceholder = (moduleKey: ModuleKey) => {
  if (moduleKey === 'users') {
    return 'Search users by name, email, phone, username, city, district, or document ID';
  }

  if (moduleKey === 'consultant') {
    return 'Search consultant records by expert, buyer, email, package title, booking ID, or document ID';
  }

  if (moduleKey === 'marketplace') {
    return 'Search marketplace by product, order ID, payment ID, seller, buyer, city, or document ID';
  }

  if (moduleKey === 'jobs') {
    return 'Search jobs by title, category, poster, city, district, or document ID';
  }

  if (moduleKey === 'forum') {
    return 'Search forum by title, tag, author, type, issue type, or document ID';
  }

  return 'Search any record by document ID, title, name, email, order ID, report ID, or transaction ID';
};

const getSearchHelperText = (moduleKey: ModuleKey) => {
  if (moduleKey === 'users') {
    return 'Search works across name, email, phone, username, city, district, and user document ID.';
  }

  if (moduleKey === 'consultant') {
    return 'Search works across expert records, packages, bookings, subscriptions, refund requests, and related document IDs.';
  }

  if (moduleKey === 'marketplace') {
    return 'Search works across products, orders, payments, refunds, seller or buyer details, and related document IDs.';
  }

  if (moduleKey === 'jobs') {
    return 'Search works across jobs, applications, city, district, category, poster details, and related document IDs.';
  }

  if (moduleKey === 'others') {
    return 'Use this tab for generic record lookup. Paste any document ID to search across the database and open the full stored record.';
  }

  return 'Search works across forum posts, tags, support reports, issue types, authors, and related document IDs.';
};

const normalizeFilters = (filters: AppliedReportFilter[]) => (
  filters.filter((filter) => {
    if (filter.type === 'dateRange') {
      return Boolean(filter.from || filter.to);
    }

    return Boolean(filter.values && filter.values.length > 0);
  })
);

const AdminReportPage: React.FC = () => {
  const [meta, setMeta] = useState<ReportMetaResponse | null>(null);
  const [selectedModule, setSelectedModule] = useState<ModuleKey>('users');
  const [results, setResults] = useState<ReportResult[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [appliedFilters, setAppliedFilters] = useState<AppliedReportFilter[]>([]);
  const [draftFilters, setDraftFilters] = useState<AppliedReportFilter[]>([]);
  const [sortBy, setSortBy] = useState<ReportSortOption>('latest');
  const [loading, setLoading] = useState(false);
  const [metaLoading, setMetaLoading] = useState(true);
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [filterPanelLoading, setFilterPanelLoading] = useState(false);
  const [loadedFilterOptions, setLoadedFilterOptions] = useState<Record<string, ReportFilterOption[]>>({});
  const [selectedResult, setSelectedResult] = useState<ReportResult | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<ReportDetailResponse | null>(null);
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [selectedAction, setSelectedAction] = useState<ModerationActionOption | null>(null);
  const [actionTargetId, setActionTargetId] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [error, setError] = useState('');
  const isLookupOnlyModule = selectedModule === 'others';

  const moduleCollections = useMemo(
    () => resolveModuleCollections(selectedModule, meta?.collections || []),
    [meta?.collections, selectedModule],
  );

  const moduleCollectionNames = useMemo(
    () => moduleCollections.map((collection) => collection.value),
    [moduleCollections],
  );

  const moduleFilters = useMemo(
    () => (meta?.filters || [])
      .filter((filter) => (
        filter.key !== '__collection' &&
        filter.collections.some((collectionName) => moduleCollectionNames.includes(collectionName))
      ))
      .map((filter) => {
        const scopedOptions = loadedFilterOptions[buildScopedFilterKey(filter.key, moduleCollectionNames)];
        return {
          ...filter,
          label: getDisplayFilterLabel(filter, selectedModule),
          options: scopedOptions ?? filter.options,
        };
      }),
    [loadedFilterOptions, meta?.filters, moduleCollectionNames, selectedModule],
  );

  const visibleFilters = useMemo(
    () => moduleFilters.filter((filter) => {
      if (selectedModule === 'others') {
        return false;
      }

      if (filter.type === 'dateRange' || filter.type === 'boolean') {
        return true;
      }

      const options = filter.options || [];
      if (options.length > 0) {
        return true;
      }

      return !filter.dynamic;
    }),
    [moduleFilters, selectedModule],
  );

  const resultColumns = useMemo(
    () => getResultTableColumns(selectedModule),
    [selectedModule],
  );

  const availableModerationActions = useMemo(
    () => getAvailableModerationActions(selectedResult, detailData),
    [selectedResult, detailData],
  );

  const hasActiveQuery = Boolean(debouncedSearch || appliedFilters.length);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 400);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [searchInput]);

  useEffect(() => {
    void fetchMeta();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [selectedModule, debouncedSearch, JSON.stringify(appliedFilters), sortBy]);

  useEffect(() => {
    if (!hasActiveQuery || moduleCollectionNames.length === 0) {
      setResults([]);
      setTotal(0);
      setTotalPages(1);
      setError('');
      return;
    }

    void fetchResults();
  }, [hasActiveQuery, moduleCollectionNames.join('|'), debouncedSearch, page, JSON.stringify(appliedFilters), sortBy]);

  useEffect(() => {
    if (!detailOpen) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (actionModalOpen) {
          closeActionModal();
          return;
        }
        closeDetailModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [actionModalOpen, detailOpen]);

  const fetchMeta = async () => {
    try {
      setMetaLoading(true);
      const response = await api.get('/admin/reporting/meta');
      if (response.data.success) {
        setMeta(response.data.data as ReportMetaResponse);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load report metadata');
    } finally {
      setMetaLoading(false);
    }
  };

  const buildRequestFilters = () => [
    ...appliedFilters,
    {
      key: '__collection',
      label: 'Collection',
      type: 'string' as const,
      values: moduleCollectionNames,
    },
  ];

  const fetchResults = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await api.get('/admin/reporting', {
        params: {
          search: debouncedSearch || undefined,
          filters: JSON.stringify(buildRequestFilters()),
          sort: sortBy,
          page,
          limit: 20,
        },
      });

      if (response.data.success) {
        const payload = response.data.data as {
          results: ReportResult[];
          total: number;
          totalPages: number;
        };

        setResults(payload.results);
        setTotal(payload.total);
        setTotalPages(payload.totalPages);
        return payload.results;
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch report results');
    } finally {
      setLoading(false);
    }

    return [] as ReportResult[];
  };

  const loadVisibleFilterOptions = async () => {
    const pendingFilters = moduleFilters.filter((filter) => (
      filter.type === 'string' &&
      filter.dynamic &&
      !loadedFilterOptions[buildScopedFilterKey(filter.key, moduleCollectionNames)]
    ));
    if (!pendingFilters.length) return;

    try {
      setFilterPanelLoading(true);

      const responses = await Promise.all(
        pendingFilters.map(async (filter) => {
          const response = await api.get('/admin/reporting/filter-options', {
            params: {
              key: filter.key,
              collections: moduleCollectionNames.join(','),
            },
          });

          return response.data.data as { key: string; options: ReportFilterOption[] };
        }),
      );

      setLoadedFilterOptions((currentOptions) => (
        responses.reduce<Record<string, ReportFilterOption[]>>((accumulator, responseData) => {
          accumulator[buildScopedFilterKey(responseData.key, moduleCollectionNames)] = responseData.options;
          return accumulator;
        }, { ...currentOptions })
      ));
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load filter options');
    } finally {
      setFilterPanelLoading(false);
    }
  };

  const openFilterPanel = async () => {
    setDraftFilters(appliedFilters);
    setFilterPanelOpen(true);
    await loadVisibleFilterOptions();
  };

  const loadResultDetail = async (result: ReportResult) => {
    const documentId = getResultDocumentId(result);
    if (!documentId) {
      return false;
    }

    const response = await api.get('/admin/reporting/detail', {
      params: {
        type: result.type,
        documentId,
      },
    });

    if (response.data.success) {
      setDetailData(response.data.data as ReportDetailResponse);
      return true;
    }

    return false;
  };

  const closeFilterPanel = () => {
    setDraftFilters(appliedFilters);
    setFilterPanelOpen(false);
  };

  const closeActionModal = () => {
    setActionModalOpen(false);
    setSelectedAction(null);
    setActionTargetId('');
    setActionReason('');
    setActionError('');
    setActionLoading(false);
  };

  const closeDetailModal = () => {
    closeActionModal();
    setDetailOpen(false);
    setDetailData(null);
    setDetailLoading(false);
    setSelectedResult(null);
  };

  const handleModuleSelect = (moduleKey: ModuleKey) => {
    setSelectedModule(moduleKey);
    setSearchInput('');
    setDebouncedSearch('');
    setAppliedFilters([]);
    setDraftFilters([]);
    setResults([]);
    setTotal(0);
    setTotalPages(1);
    setError('');
    setFilterPanelOpen(false);
    closeDetailModal();
  };

  const getFilterValues = (filters: AppliedReportFilter[], filterKey: string) => (
    filters.find((filter) => filter.key === filterKey)?.values || []
  );

  const getDateRangeValue = (filters: AppliedReportFilter[], filterKey: string) => {
    const filter = filters.find((entry) => entry.key === filterKey);
    return {
      from: filter?.from || '',
      to: filter?.to || '',
    };
  };

  const toggleDraftFilterValue = (filterDefinition: ReportFilterDefinition, optionValue: string | boolean) => {
    setDraftFilters((currentFilters) => {
      const existing = currentFilters.find((filter) => filter.key === filterDefinition.key);
      const currentValues = existing?.values || [];
      const nextValues = currentValues.some((value) => String(value) === String(optionValue))
        ? currentValues.filter((value) => String(value) !== String(optionValue))
        : [...currentValues, optionValue];

      const remaining = currentFilters.filter((filter) => filter.key !== filterDefinition.key);
      if (nextValues.length === 0) {
        return remaining;
      }

      return [
        ...remaining,
        {
          key: filterDefinition.key,
          label: filterDefinition.label,
          type: filterDefinition.type,
          fieldPath: filterDefinition.fieldPath,
          values: nextValues,
        },
      ];
    });
  };

  const updateDraftDateRange = (filterDefinition: ReportFilterDefinition, field: 'from' | 'to', value: string) => {
    setDraftFilters((currentFilters) => {
      const existing = currentFilters.find((filter) => filter.key === filterDefinition.key);
      const remaining = currentFilters.filter((filter) => filter.key !== filterDefinition.key);
      const nextFilter: AppliedReportFilter = {
        key: filterDefinition.key,
        label: filterDefinition.label,
        type: 'dateRange',
        from: field === 'from' ? value : existing?.from,
        to: field === 'to' ? value : existing?.to,
      };

      if (!nextFilter.from && !nextFilter.to) {
        return remaining;
      }

      return [...remaining, nextFilter];
    });
  };

  const applyFilters = () => {
    setAppliedFilters(normalizeFilters(draftFilters));
    setFilterPanelOpen(false);
  };

  const resetDraftFilters = () => {
    setDraftFilters([]);
  };

  const removeAppliedFilter = (filterKey: string) => {
    setAppliedFilters((currentFilters) => currentFilters.filter((filter) => filter.key !== filterKey));
  };

  const clearAllFilters = () => {
    setAppliedFilters([]);
    setDraftFilters([]);
  };

  const getFilterChipLabel = (filter: AppliedReportFilter) => {
    if (filter.type === 'dateRange') {
      return `${filter.label}: ${filter.from || '...'} to ${filter.to || '...'}`;
    }

    const labels = (filter.values || []).map((value) => humanize(String(value)));
    return labels.length > 2
      ? `${filter.label}: ${labels.slice(0, 2).join(', ')} +${labels.length - 2}`
      : `${filter.label}: ${labels.join(', ')}`;
  };

  const openResultDetail = async (result: ReportResult) => {
    try {
      setSelectedResult(result);
      setDetailOpen(true);
      setDetailLoading(true);
      setDetailData(null);
      await loadResultDetail(result);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load record details');
      setDetailOpen(false);
      setSelectedResult(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const openActionModal = (action: ModerationActionOption, targetId = '') => {
    setSelectedAction(action);
    setActionTargetId(targetId);
    setActionReason('');
    setActionError('');
    setActionModalOpen(true);
  };

  const submitAction = async () => {
    if (!selectedResult || !selectedAction) {
      return;
    }

    if (!actionReason.trim()) {
      setActionError('Reason is required');
      return;
    }

    try {
      setActionLoading(true);
      setActionError('');

      await api.post('/admin/reporting/action', {
        type: selectedResult.type,
        documentId: getResultDocumentId(selectedResult),
        action: selectedAction.key,
        targetId: actionTargetId || undefined,
        reason: actionReason.trim(),
      });

      closeActionModal();

      const refreshedResults = hasActiveQuery ? await fetchResults() : [];
      const updatedResult = refreshedResults.find((entry) => entry.id === selectedResult.id) || selectedResult;
      setSelectedResult(updatedResult);
      setDetailLoading(true);
      await loadResultDetail(updatedResult);
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to apply action');
    } finally {
      setActionLoading(false);
      setDetailLoading(false);
    }
  };

  return (
    <div className="page-shell-wide space-y-6">
      <div className="rounded-3xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="overflow-x-auto">
          <div className="flex min-w-max gap-2">
            {moduleTabs.map((module) => (
              <button
                key={module.key}
                onClick={() => handleModuleSelect(module.key)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                  selectedModule === module.key
                    ? 'bg-[#2d5016] text-white'
                    : 'border border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100'
                }`}
              >
                {module.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-4 xl:flex-row xl:items-end">
          <div className="relative flex-1">
            <svg className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={getSearchPlaceholder(selectedModule)}
              className="w-full rounded-2xl border border-gray-300 py-3 pl-12 pr-4 text-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20"
            />
          </div>

          {!isLookupOnlyModule && (
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="min-w-[180px] sm:min-w-[180px]">
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-400">Sort</label>
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value as ReportSortOption)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-700 focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20"
                >
                  {(meta?.sortOptions || [
                    { value: 'latest', label: 'Latest' },
                    { value: 'oldest', label: 'Oldest' },
                    { value: 'alphabetical', label: 'Alphabetical' },
                  ]).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-[160px] sm:min-w-[160px]">
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-400">Filters</label>
                <button
                  onClick={() => { void openFilterPanel(); }}
                  className="inline-flex w-full items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
                >
                  Filter Options{appliedFilters.length > 0 ? ` (${appliedFilters.length})` : ''}
                </button>
              </div>
            </div>
          )}
        </div>

        {!isLookupOnlyModule && (
          <p className="mt-3 text-sm text-gray-500">
            {getSearchHelperText(selectedModule)}
          </p>
        )}

        {!isLookupOnlyModule && appliedFilters.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {appliedFilters.map((filter) => (
              <span key={filter.key} className="inline-flex items-center gap-2 rounded-full border border-[#2d5016]/20 bg-[#2d5016]/10 px-3 py-1.5 text-xs font-medium text-[#2d5016]">
                {getFilterChipLabel(filter)}
                <button type="button" onClick={() => removeAppliedFilter(filter.key)} className="text-[#2d5016] hover:text-[#1e3a0f]">
                  ×
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={clearAllFilters}
              className="rounded-full border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-50"
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {hasActiveQuery && (
        <>
          {!metaLoading && !loading && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {moduleTabs.find((module) => module.key === selectedModule)?.label} results
                </p>
                <p className="text-xs text-gray-500">
                  {total.toLocaleString()} matches with {sortBy === 'alphabetical' ? 'alphabetical' : humanize(sortBy)} sorting
                </p>
              </div>
              <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
                Search scope: {moduleCollections.map((collection) => collection.label).join(', ') || 'None'}
              </p>
            </div>
          )}

          <div className="mt-6 space-y-4">
            {metaLoading || loading ? (
              <div className="rounded-3xl border border-gray-200 bg-white p-10 text-center text-gray-500 shadow-sm">
                Loading search results...
              </div>
            ) : results.length === 0 ? (
              <div className="rounded-3xl border border-gray-200 bg-white p-10 text-center text-gray-500 shadow-sm">
                No records matched the current search and filters.
              </div>
            ) : (
              <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
                <p className="px-4 pt-3 text-xs text-gray-500 sm:hidden">Swipe sideways to see all columns.</p>
                <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                  <table className="w-full min-w-[960px] divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        {resultColumns.map((column) => (
                          <th
                            key={column.key}
                            className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500"
                          >
                            {column.label}
                          </th>
                        ))}
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                          Matched
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 bg-white">
                      {results.map((result) => (
                        <tr
                          key={`${result.type}-${result.id}`}
                          onClick={() => { void openResultDetail(result); }}
                          className="cursor-pointer transition-colors hover:bg-gray-50"
                        >
                          {resultColumns.map((column) => (
                            <td key={column.key} className="px-4 py-3 text-sm text-gray-700">
                              <div className="max-w-[200px] truncate sm:max-w-[280px]">
                                {column.render(result)}
                              </div>
                            </td>
                          ))}
                          <td className="px-4 py-3 text-sm text-gray-500">
                            <span className="inline-flex rounded-full border border-gray-200 bg-white px-2.5 py-1 text-xs font-semibold text-gray-600">
                              {humanize(result.matchedField)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {total > 0 && (
            <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-gray-600">
                Showing page {page} of {totalPages} with {total.toLocaleString()} total results.
              </p>

              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((currentPage) => Math.max(1, currentPage - 1))}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((currentPage) => currentPage + 1)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {typeof document !== 'undefined' && detailOpen && createPortal(
        <div className="fixed inset-0 z-[140] h-screen w-screen overflow-y-auto bg-black/70 p-3 sm:p-4" onClick={closeDetailModal}>
          <div
            className="relative mx-auto my-3 flex max-h-[calc(100vh-1.5rem)] w-full max-w-6xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl sm:my-6 sm:max-h-[calc(100vh-2rem)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex flex-col gap-4 border-b border-gray-200 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:py-5">
              <div>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-semibold text-gray-700">
                    {detailData ? humanize(detailData.type) : 'Record'}
                  </span>
                  {detailData?.module && (
                    <span className="rounded-full border border-gray-200 bg-white px-2.5 py-1 text-xs font-semibold text-gray-600">
                      {detailData.module}
                    </span>
                  )}
                  {detailData?.status && (
                    <span className="rounded-full border border-[#2d5016]/15 bg-[#2d5016]/10 px-2.5 py-1 text-xs font-semibold text-[#2d5016]">
                      {humanize(detailData.status)}
                    </span>
                  )}
                </div>
                <h2 className="mt-3 text-xl font-bold text-gray-900 sm:text-2xl">
                  {detailLoading ? 'Loading record...' : (detailData?.title || 'Record Details')}
                </h2>
                {detailData?.subtitle && (
                  <p className="mt-1 text-sm leading-6 text-gray-500">{detailData.subtitle}</p>
                )}
              </div>
              <div className="flex flex-col items-start gap-3 sm:items-end">
                {availableModerationActions.length > 0 && !detailLoading && (
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    {availableModerationActions.map((action) => (
                      <button
                        key={action.key}
                        type="button"
                        onClick={() => openActionModal(action)}
                        className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                          action.tone === 'danger'
                            ? 'bg-red-600 text-white hover:bg-red-700'
                            : action.tone === 'warning'
                              ? 'bg-amber-500 text-white hover:bg-amber-600'
                              : 'bg-[#2d5016] text-white hover:bg-[#1e3a0f]'
                        }`}
                      >
                        {action.label}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={closeDetailModal}
                  className="text-2xl font-bold text-gray-400 transition-colors hover:text-gray-700"
                >
                  ×
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-gray-50 px-4 py-4 sm:px-6 sm:py-6">
              {detailLoading ? (
                <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-gray-500 shadow-sm">
                  Loading full details...
                </div>
              ) : !detailData ? (
                <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-gray-500 shadow-sm">
                  Record details could not be loaded.
                </div>
              ) : (
                <div className="space-y-6">
                  {detailData.overview.length > 0 && (
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                      {detailData.overview.map((field) => (
                        <div key={field.label} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">{field.label}</p>
                          <p className="mt-2 break-words text-sm font-medium leading-6 text-gray-800">
                            {formatPopupValue(field.value)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {detailData.sections.map((section) => (
                    <div key={section.key} className="rounded-2xl border border-gray-200 bg-white shadow-sm">
                      <div className="border-b border-gray-200 px-5 py-4">
                        <h3 className="text-lg font-semibold text-gray-900">{section.title}</h3>
                        {section.description && (
                          <p className="mt-1 text-sm leading-6 text-gray-500">{section.description}</p>
                        )}
                      </div>

                      {section.type === 'fields' ? (
                        <div className="grid gap-4 px-5 py-5 md:grid-cols-2 xl:grid-cols-3">
                          {(section.fields || []).map((field) => (
                            <div key={field.label} className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">{field.label}</p>
                              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-gray-700">
                                {formatPopupValue(field.value)}
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="-mx-5 overflow-x-auto px-5">
                          <table className="w-full min-w-[720px] divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                              <tr>
                                {(section.columns || []).map((column) => (
                                  <th
                                    key={column.key}
                                    className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500"
                                  >
                                    {column.label}
                                  </th>
                                ))}
                                {section.key === 'comments' && selectedResult?.type === 'forumposts' && (
                                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                                    Actions
                                  </th>
                                )}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200 bg-white">
                              {(section.rows || []).map((row, rowIndex) => (
                                <tr key={`${section.key}-${rowIndex}`}>
                                  {(section.columns || []).map((column) => (
                                    <td key={column.key} className="px-4 py-3 align-top text-sm text-gray-700">
                                      <div className="max-w-[220px] whitespace-pre-wrap break-words sm:max-w-[280px]">
                                        {formatPopupValue(row[column.key] ?? null)}
                                      </div>
                                    </td>
                                  ))}
                                  {section.key === 'comments' && selectedResult?.type === 'forumposts' && (
                                    <td className="px-4 py-3 align-top text-sm text-gray-700">
                                      {String(row.status || '').toLowerCase() === 'deleted' ? (
                                        <span className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-semibold text-gray-500">
                                          Deleted
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => openActionModal({ key: 'delete-comment', label: 'Delete Comment', tone: 'danger' }, String(row.commentId || ''))}
                                          className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-700"
                                        >
                                          Delete Comment
                                        </button>
                                      )}
                                    </td>
                                  )}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}

      {typeof document !== 'undefined' && actionModalOpen && selectedAction && createPortal(
        <div className="fixed inset-0 z-[160] flex items-center justify-center bg-black/75 p-4" onClick={closeActionModal}>
          <div
            className="w-full max-w-lg rounded-3xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="border-b border-gray-200 px-5 py-4">
              <h3 className="text-lg font-bold text-gray-900">{selectedAction.label}</h3>
              <p className="mt-1 text-sm leading-6 text-gray-500">
                Add the reason for this admin action. It will be stored in the moderation record.
              </p>
            </div>

            <div className="space-y-4 px-5 py-5">
              <textarea
                value={actionReason}
                onChange={(event) => setActionReason(event.target.value)}
                rows={5}
                placeholder="Write the reason here..."
                className="w-full rounded-2xl border border-gray-300 px-4 py-3 text-sm text-gray-700 focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20"
              />

              {actionError && (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {actionError}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-gray-200 px-5 py-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeActionModal}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitAction}
                disabled={actionLoading}
                className={`rounded-lg px-4 py-2.5 text-sm font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                  selectedAction.tone === 'danger'
                    ? 'bg-red-600 hover:bg-red-700'
                    : selectedAction.tone === 'warning'
                      ? 'bg-amber-500 hover:bg-amber-600'
                      : 'bg-[#2d5016] hover:bg-[#1e3a0f]'
                }`}
              >
                {actionLoading ? 'Submitting...' : 'Submit Action'}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {typeof document !== 'undefined' && filterPanelOpen && createPortal(
        <div className="fixed inset-0 z-[140] h-screen w-screen bg-black/70" onClick={closeFilterPanel}>
          <div
            className="absolute right-0 top-0 flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-4 py-4 sm:px-6 sm:py-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Filters</h2>
                <p className="mt-1 text-sm leading-6 text-gray-500">
                  Choose any filters you want for {moduleTabs.find((module) => module.key === selectedModule)?.label}. Only filters with real available values are shown here.
                </p>
              </div>
              <button onClick={closeFilterPanel} className="text-2xl font-bold text-gray-400 hover:text-gray-700">
                ×
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
              {filterPanelLoading ? (
                <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6 text-sm text-gray-500">
                  Loading filter options...
                </div>
              ) : visibleFilters.length === 0 ? (
                <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6 text-sm text-gray-500">
                  No filters are available for this module yet.
                </div>
              ) : (
                <div className="space-y-6">
                  {visibleFilters.map((filter) => {
                    const currentValues = getFilterValues(draftFilters, filter.key);
                    const dateRange = getDateRangeValue(draftFilters, filter.key);
                    const options = filter.type === 'boolean'
                      ? (filter.options || [
                        { label: 'True', value: true },
                        { label: 'False', value: false },
                      ])
                      : (filter.options || []);

                    return (
                      <div key={filter.key} className="rounded-2xl border border-gray-200 p-4">
                        <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-500">{filter.label}</h3>

                        {filter.type === 'dateRange' ? (
                          <div className="mt-4 grid gap-4 md:grid-cols-2">
                            <div>
                              <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-400">From</label>
                              <input
                                type="date"
                                value={dateRange.from}
                                onChange={(event) => updateDraftDateRange(filter, 'from', event.target.value)}
                                className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20"
                              />
                            </div>
                            <div>
                              <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-400">To</label>
                              <input
                                type="date"
                                value={dateRange.to}
                                onChange={(event) => updateDraftDateRange(filter, 'to', event.target.value)}
                                className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20"
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="mt-4 grid gap-3 sm:grid-cols-2">
                            {options.map((option) => {
                              const isChecked = currentValues.some((value) => String(value) === String(option.value));

                              return (
                                <label key={String(option.value)} className="flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-50">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => toggleDraftFilterValue(filter, option.value)}
                                    className="h-4 w-4 rounded border-gray-300 text-[#2d5016] focus:ring-[#2d5016]"
                                  />
                                  <span>{option.label}</span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-gray-200 px-4 py-4 sm:flex-row sm:justify-end sm:px-6 sm:py-5">
              <button
                onClick={resetDraftFilters}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
              >
                Reset
              </button>
              <button
                onClick={closeFilterPanel}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={applyFilters}
                className="rounded-lg bg-[#2d5016] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1e3a0f]"
              >
                Save Filters
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
};

export default AdminReportPage;
