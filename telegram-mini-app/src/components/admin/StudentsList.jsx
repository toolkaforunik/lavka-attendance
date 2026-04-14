import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
    Search, Trash2, Loader2, User, ChevronLeft, ChevronRight,
    CheckSquare, Square, AlertTriangle, X, Filter
} from 'lucide-react';

const STUDENTS_PER_PAGE = 20;

const StudentsList = ({ initData }) => {
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(0);
    const [search, setSearch] = useState('');
    const [filterGroup, setFilterGroup] = useState('');
    const [groups, setGroups] = useState([]);
    const [selected, setSelected] = useState(new Set());
    const [deleting, setDeleting] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [notification, setNotification] = useState(null);
    const [showFilters, setShowFilters] = useState(false);

    const showNotif = (message, type = 'success') => {
        setNotification({ message, type });
        setTimeout(() => setNotification(null), 3000);
    };

    const fetchStudents = useCallback(async () => {
        setLoading(true);
        try {
            let url = `/api/admin/students?initData=${encodeURIComponent(initData)}&offset=${page * STUDENTS_PER_PAGE}`;
            if (filterGroup) url += `&group_name=${encodeURIComponent(filterGroup)}`;
            if (search.trim()) url += `&search=${encodeURIComponent(search.trim())}`;

            const res = await fetch(url);
            if (!res.ok) throw new Error(`Error: ${res.status}`);
            const data = await res.json();
            setStudents(data.students || []);
            setTotal(data.total || 0);
        } catch (e) {
            console.error('Error fetching students:', e);
        } finally {
            setLoading(false);
        }
    }, [initData, page, filterGroup, search]);

    const fetchGroups = useCallback(async () => {
        try {
            const res = await fetch(`/api/get_available_groups?initData=${encodeURIComponent(initData)}`);
            if (res.ok) {
                const data = await res.json();
                setGroups(data.groups || []);
            }
        } catch (e) {
            console.error('Error fetching groups:', e);
        }
    }, [initData]);

    useEffect(() => { fetchStudents(); }, [fetchStudents]);
    useEffect(() => { fetchGroups(); }, [fetchGroups]);

    // Сброс страницы при смене фильтров
    useEffect(() => { setPage(0); setSelected(new Set()); }, [search, filterGroup]);

    const toggleSelect = (id) => {
        setSelected(prev => {
            const next = new Set(prev);
            next.has(id) ? next.delete(id) : next.add(id);
            return next;
        });
    };

    const toggleAll = () => {
        if (selected.size === students.length) {
            setSelected(new Set());
        } else {
            setSelected(new Set(students.map(s => s.tg_userid)));
        }
    };

    const handleBulkDelete = async () => {
        if (selected.size === 0) return;
        setDeleting(true);
        try {
            const res = await fetch('/api/admin/bulk_delete', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    initData,
                    target_tg_userids: [...selected]
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.detail || 'Error');
            showNotif(`Удалено: ${data.deleted?.length || 0}`);
            setSelected(new Set());
            setShowConfirm(false);
            fetchStudents();
        } catch (e) {
            showNotif(e.message, 'error');
        } finally {
            setDeleting(false);
        }
    };

    const handleDeleteOne = async (tg_userid) => {
        setDeleting(true);
        try {
            const res = await fetch('/api/admin/delete_user', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ initData, target_tg_userid: tg_userid })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.detail || 'Error');
            showNotif('Студент удален');
            setSelected(prev => { const n = new Set(prev); n.delete(tg_userid); return n; });
            fetchStudents();
        } catch (e) {
            showNotif(e.message, 'error');
        } finally {
            setDeleting(false);
        }
    };

    const totalPages = Math.ceil(total / STUDENTS_PER_PAGE);

    return (
        <div>
            {/* Notification */}
            {notification && (
                <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={`mb-4 p-3 rounded-xl text-sm font-medium ${
                        notification.type === 'error' ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400'
                    }`}
                >
                    {notification.message}
                </motion.div>
            )}

            {/* Search & Filters */}
            <div className="mb-4 space-y-3">
                <div className="flex gap-2">
                    <div className="flex-1 relative">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--hint-color)]" />
                        <input
                            type="text"
                            placeholder="Поиск по логину, ФИО, ID..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-[var(--text-color)] text-sm focus:outline-none focus:border-[var(--button-color)]/50"
                        />
                    </div>
                    <button
                        onClick={() => setShowFilters(!showFilters)}
                        className={`p-2.5 rounded-xl border transition-colors ${
                            showFilters || filterGroup
                                ? 'bg-[var(--button-color)]/20 border-[var(--button-color)]/50 text-[var(--button-color)]'
                                : 'bg-white/5 border-white/10 text-[var(--hint-color)]'
                        }`}
                    >
                        <Filter size={16} />
                    </button>
                </div>

                {showFilters && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}>
                        <select
                            value={filterGroup}
                            onChange={(e) => setFilterGroup(e.target.value)}
                            className="w-full py-2.5 px-3 rounded-xl bg-white/5 border border-white/10 text-[var(--text-color)] text-sm focus:outline-none"
                        >
                            <option value="">Все группы</option>
                            {groups.map(g => (
                                <option key={g} value={g}>{g}</option>
                            ))}
                        </select>
                    </motion.div>
                )}
            </div>

            {/* Header with select all & bulk delete */}
            <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                    <button onClick={toggleAll} className="text-[var(--hint-color)] hover:text-[var(--text-color)] transition-colors">
                        {selected.size === students.length && students.length > 0
                            ? <CheckSquare size={18} className="text-[var(--button-color)]" />
                            : <Square size={18} />
                        }
                    </button>
                    <span className="text-sm text-[var(--hint-color)]">
                        {total} студентов{selected.size > 0 && ` (${selected.size} выбрано)`}
                    </span>
                </div>

                {selected.size > 0 && (
                    <motion.button
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        onClick={() => setShowConfirm(true)}
                        className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-400 text-sm font-medium hover:bg-red-500/30 transition-colors flex items-center gap-1.5"
                    >
                        <Trash2 size={14} />
                        Удалить ({selected.size})
                    </motion.button>
                )}
            </div>

            {/* Students list */}
            {loading ? (
                <div className="flex justify-center py-12">
                    <Loader2 className="animate-spin text-[var(--button-color)]" size={24} />
                </div>
            ) : students.length === 0 ? (
                <div className="text-center py-12 text-[var(--hint-color)]">
                    Студенты не найдены
                </div>
            ) : (
                <div className="space-y-2">
                    {students.map((s, i) => (
                        <motion.div
                            key={s.tg_userid}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.02 }}
                            className={`p-3 rounded-xl glass border transition-colors ${
                                selected.has(s.tg_userid) ? 'border-[var(--button-color)]/50 bg-[var(--button-color)]/5' : 'border-white/10'
                            }`}
                        >
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => toggleSelect(s.tg_userid)}
                                    className="flex-shrink-0 text-[var(--hint-color)]"
                                >
                                    {selected.has(s.tg_userid)
                                        ? <CheckSquare size={18} className="text-[var(--button-color)]" />
                                        : <Square size={18} />
                                    }
                                </button>

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-0.5">
                                        <User size={14} className="text-[var(--text-color)] flex-shrink-0" />
                                        <span className="text-[var(--text-color)] text-sm font-medium truncate">
                                            {s.fio || s.login || `ID: ${s.tg_userid}`}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs text-[var(--hint-color)]">
                                        {s.group_name && <span>{s.group_name}</span>}
                                        {s.group_name && s.login && <span>·</span>}
                                        {s.login && <span>{s.login}</span>}
                                    </div>
                                </div>

                                <button
                                    onClick={() => handleDeleteOne(s.tg_userid)}
                                    disabled={deleting}
                                    className="flex-shrink-0 p-2 rounded-lg bg-white/5 text-[var(--hint-color)] hover:bg-red-500/20 hover:text-red-500 transition-colors"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 mt-4 pt-4 border-t border-white/10">
                    <button
                        onClick={() => setPage(p => Math.max(0, p - 1))}
                        disabled={page === 0}
                        className="p-2 rounded-lg bg-white/5 text-[var(--hint-color)] hover:bg-white/10 disabled:opacity-30 transition-colors"
                    >
                        <ChevronLeft size={16} />
                    </button>
                    <span className="text-sm text-[var(--hint-color)]">
                        {page + 1} / {totalPages}
                    </span>
                    <button
                        onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                        disabled={page >= totalPages - 1}
                        className="p-2 rounded-lg bg-white/5 text-[var(--hint-color)] hover:bg-white/10 disabled:opacity-30 transition-colors"
                    >
                        <ChevronRight size={16} />
                    </button>
                </div>
            )}

            {/* Confirm modal */}
            {showConfirm && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <motion.div
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="w-full max-w-sm rounded-2xl p-6 glass border border-white/10"
                    >
                        <div className="flex items-center mb-4">
                            <div className="p-2 rounded-full mr-3 bg-red-500/20 text-red-500">
                                <AlertTriangle size={24} />
                            </div>
                            <h3 className="text-lg font-bold text-[var(--text-color)]">Удаление студентов</h3>
                        </div>
                        <p className="text-[var(--hint-color)] mb-6">
                            Удалить {selected.size} студентов из базы данных? Это действие необратимо.
                        </p>
                        <div className="flex space-x-3">
                            <button
                                onClick={() => setShowConfirm(false)}
                                disabled={deleting}
                                className="flex-1 py-2.5 px-4 rounded-xl bg-white/10 text-[var(--text-color)] font-medium hover:bg-white/20 transition-colors"
                            >
                                Отмена
                            </button>
                            <button
                                onClick={handleBulkDelete}
                                disabled={deleting}
                                className="flex-1 py-2.5 px-4 rounded-xl bg-red-500 text-white font-medium hover:bg-red-600 transition-colors flex items-center justify-center"
                            >
                                {deleting ? <Loader2 className="animate-spin" size={18} /> : 'Удалить'}
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </div>
    );
};

export default StudentsList;
