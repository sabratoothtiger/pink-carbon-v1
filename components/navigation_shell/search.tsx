"use client"

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { SearchInput } from '@/components/ui/search-input'
import { Button } from 'primereact/button'
import { createClient } from "@/lib/supabase/client"

interface SearchResult {
  id: string
  type: 'workqueue_item' | 'other'
  title: string
  subtitle?: string
  status?: string
  returnYear?: number 
  href: string
}

interface SearchProps {
  accountId?: string | null
}

// TODO: Debounce input and clean up 
export default function Search({ accountId }: SearchProps) {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [showSearchResults, setShowSearchResults] = useState(false)
  const [searchLoading, setSearchLoading] = useState(false)
  // Collapsed to an icon until clicked; collapses again on blur if nothing is typed.
  const [expanded, setExpanded] = useState(false)
  const supabase = createClient()

  const performSearch = async (query: string) => {
    // Strip characters that have meaning in PostgREST filter syntax.
    query = query.replace(/[,()%*\\]/g, ' ').trim()
    if (!query || !accountId) {
      setSearchResults([])
      setShowSearchResults(false)
      setSearchLoading(false)
      return
    }

    setSearchLoading(true)
    setShowSearchResults(true)

    try {
      const results: SearchResult[] = []

      // Search Workqueue Items (simplified query to avoid join issues)
      const { data: workqueueItems, error } = await supabase
        .from("workqueue")
        .select(`
          id,
          identifier,
          status_id, 
          statuses ( name_internal ),
          received_at,
          position,
          external_queue_position,
          return_year,
          notes
        `)
        .or(`identifier.ilike.%${query}%,notes.ilike.%${query}%`)
        .limit(5)
        .eq(`account_id`, `${accountId}`)

      if (error) {
        console.error('Supabase search error:', error)
        setSearchResults([])
        return
      }

      if (workqueueItems) {

        const { data: accountRow } = await supabase
          .from("accounts")
          .select("status_overrides")
          .eq("id", accountId)
          .maybeSingle()
        const statusOverrides = (accountRow?.status_overrides ?? {}) as Record<string, { name_internal?: string }>

        workqueueItems.forEach((item: any) => {
          // Use account-specific workqueue route if in account context
          const itemHref = `/account/${accountId}/workqueue?item=${item.id}`
            
          const statusName = statusOverrides[String(item.status_id)]?.name_internal?.trim() || item.statuses?.name_internal
            
          results.push({
            id: item.id,
            type: 'workqueue_item',
            title: `${item.identifier || `Item ${item.id}`}`,
            subtitle: `${statusName || 'Unknown Status'} • Position: ${item.position || 'N/A'}`,
            status: statusName || `Unknown Status`,
            returnYear: item.return_year,
            href: itemHref
          })
        })
      }

      setSearchResults(results)
    } catch (error) {
      console.error('Search error:', error)
      setSearchResults([])
    } finally {
      setSearchLoading(false)
    }
  }

  const handleResultClick = (result: SearchResult) => {
    router.push(result.href)
    setSearchTerm("")
    setSearchResults([])
    setShowSearchResults(false)
  }

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      performSearch(searchTerm)
    }, 300)

    return () => clearTimeout(timeoutId)
  }, [searchTerm])

  const getResultIcon = (type: string) => {
    switch (type) {
      case 'workqueue_item':
        return 'pi pi-file'
      default:
        return 'pi pi-search'
    }
  }

  // Search is scoped to an account, so there is nothing to search outside one.
  if (!accountId) return null

  if (!expanded) {
    return (
      <Button
        icon="pi pi-search"
        rounded
        onClick={() => setExpanded(true)}
        aria-label="Search"
        tooltip="Search"
        tooltipOptions={{ position: "bottom" }}
      />
    )
  }

  return (
    <div className="relative w-72 lg:w-96">
      <SearchInput
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        onFocus={() => searchTerm && setShowSearchResults(true)}
        loading={searchLoading}
        autoFocus
        onBlur={() => {
          if (!searchTerm) setExpanded(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setSearchTerm('')
            setShowSearchResults(false)
            setExpanded(false)
          }
        }}
      />
      {/* Search Results Dropdown */}
      {showSearchResults && searchResults.length > 0 && (
        <div className="absolute top-full right-0 z-50 mt-2 max-h-80 w-full min-w-[20rem] overflow-y-auto rounded-xl border border-app-border bg-app-panel shadow-xl">
          {searchResults.map((result) => (
            <div
              key={`${result.type}-${result.id}`}
              onClick={() => handleResultClick(result)}
              className="p-4 cursor-pointer border-b border-app-border last:border-b-0 hover:bg-app-accent-soft flex items-start gap-4 transition-colors duration-150"
            >
              <div className="mt-1">
                <i className={`${getResultIcon(result.type)} text-app-accent text-lg`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-app-text text-base leading-snug">{result.title}</div>
                {result.subtitle && (
                  <div className="text-sm text-app-muted mt-1 leading-relaxed">{result.subtitle}</div>
                )}
              </div>
              <div className="flex flex-col gap-2 flex-shrink-0">
                {result.returnYear && (
                  <span className="text-xs bg-sky-500/15 text-sky-500 px-3 py-1.5 rounded-full font-medium text-center">
                    {result.returnYear}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* No Results */}
      {showSearchResults && searchTerm && searchResults.length === 0 && !searchLoading && (
        <div className="absolute top-full right-0 z-50 mt-2 w-full rounded-xl border border-app-border bg-app-panel p-6 text-center shadow-xl">
          <div className="text-app-muted text-sm leading-relaxed">
            No results found for "{searchTerm}"
          </div>
        </div>
      )}
    </div>
  )
}