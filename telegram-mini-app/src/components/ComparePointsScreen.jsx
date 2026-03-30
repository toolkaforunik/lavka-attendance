import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Users, Loader2, AlertTriangle, ChevronDown, Search, Check, X, Trophy, Minus } from 'lucide-react';
import apiService from '../services/apiService';
import pointsService from '../services/pointsService';

// Палитра цветов для пользователей
const USER_COLORS = [
    '#3b82f6', // blue
    '#ef4444', // red
    '#22c55e', // green
    '#f59e0b', // amber
    '#8b5cf6', // violet
    '#ec4899', // pink
    '#06b6d4', // cyan
    '#f97316', // orange
    '#14b8a6', // teal
    '#6366f1', // indigo
];

// Короткое имя (Фамилия И.)
const shortName = (fio) => {
    if (!fio) return '?';
    const parts = fio.trim().split(/\s+/);
    if (parts.length === 1) return parts[0];
    if (parts.length === 2) return `${parts[0]} ${parts[1][0]}.`;
    return `${parts[0]} ${parts[1][0]}.${parts[2] ? ' ' + parts[2][0] + '.' : ''}`;
};

// Шаг 1: Выбор пользователей
const UserSelectionStep = ({ initData, onSelect, onBack }) => {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState([]);
    const [search, setSearch] = useState('');

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const data = await apiService.getGroupUsers(initData);
                const validUsers = (data.users || []).filter(
                    u => u && typeof u === 'object' && u.fio
                );
                setUsers(validUsers);
            } catch (e) {
                console.error('Failed to load group users:', e);
            } finally {
                setLoading(false);
            }
        };
        fetchUsers();
    }, [initData]);

    const filtered = useMemo(() => {
        if (!search.trim()) return users;
        const q = search.toLowerCase();
        return users.filter(u => u.fio?.toLowerCase().includes(q));
    }, [users, search]);

    const toggleUser = (tgId) => {
        setSelected(prev =>
            prev.includes(tgId)
                ? prev.filter(id => id !== tgId)
                : prev.length < 10 ? [...prev, tgId] : prev
        );
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-64">
                <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    className="text-[var(--button-color)] mb-4"
                >
                    <Loader2 size={48} />
                </motion.div>
                <p className="text-[var(--text-color)] font-medium">Загрузка группы...</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full">
            {/* Search */}
            <div className="relative mb-4">
                <Search className="absolute left-3 top-3 text-[var(--hint-color)]" size={18} />
                <input
                    type="text"
                    placeholder="Поиск по имени..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl border bg-white/5 border-white/10 text-[var(--text-color)] placeholder-[var(--hint-color)] outline-none focus:ring-2 focus:ring-blue-500/20"
                />
            </div>

            {/* Selected count */}
            <div className="flex items-center justify-between mb-3 px-1">
                <span className="text-sm text-[var(--hint-color)]">
                    Выбрано: <span className="font-bold text-[var(--button-color)]">{selected.length}</span> / 10
                </span>
                {selected.length > 0 && (
                    <button
                        className="text-sm text-red-400 font-medium"
                        onClick={() => setSelected([])}
                    >
                        Сбросить
                    </button>
                )}
            </div>

            {/* User list */}
            <div className="flex-1 overflow-y-auto space-y-2 pb-20">
                {filtered.map((user, idx) => {
                    const isSelected = selected.includes(user.tg_id);
                    return (
                        <motion.button
                            key={user.tg_id}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => toggleUser(user.tg_id)}
                            className={`w-full flex items-center p-3.5 rounded-xl border transition-all ${
                                isSelected
                                    ? 'border-[var(--button-color)] bg-blue-500/10'
                                    : 'border-white/10 bg-white/5 hover:bg-white/10'
                            }`}
                        >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center mr-3 flex-shrink-0 transition-colors ${
                                isSelected ? 'bg-[var(--button-color)] text-white' : 'bg-white/10 text-[var(--hint-color)]'
                            }`}>
                                {isSelected ? <Check size={16} /> : <span className="text-xs font-bold">{idx + 1}</span>}
                            </div>
                            <span className="text-[var(--text-color)] font-medium text-left flex-1 truncate">
                                {user.fio}
                            </span>
                            {isSelected && (
                                <div
                                    className="w-3 h-3 rounded-full ml-2 flex-shrink-0"
                                    style={{ backgroundColor: USER_COLORS[selected.indexOf(user.tg_id) % USER_COLORS.length] }}
                                />
                            )}
                        </motion.button>
                    );
                })}
                {filtered.length === 0 && (
                    <p className="text-center text-[var(--hint-color)] py-8">Никого не найдено</p>
                )}
            </div>

            {/* Compare button */}
            <div className="fixed bottom-0 left-0 right-0 p-4 bg-[var(--bg-color)]/90 backdrop-blur-md border-t border-white/5">
                <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    disabled={selected.length < 2}
                    onClick={() => onSelect(selected)}
                    className="w-full max-w-md mx-auto block h-12 rounded-xl shadow-lg shadow-blue-500/20 font-semibold text-white bg-[var(--button-color)] disabled:opacity-40"
                >
                    {selected.length < 2 ? 'Выберите минимум 2 студентов' : `Сравнить (${selected.length})`}
                </motion.button>
            </div>
        </div>
    );
};

// Компонент одной полоски сравнения
const CompareBar = ({ value, max, color, fio, isLeader }) => {
    const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;

    return (
        <div className="flex items-center gap-2 mb-1.5">
            <div className="w-20 flex-shrink-0 flex items-center gap-1">
                {isLeader && <Trophy size={12} className="text-yellow-500 flex-shrink-0" />}
                <span className="text-xs text-[var(--hint-color)] truncate">{shortName(fio)}</span>
            </div>
            <div className="flex-1 h-5 bg-black/5 rounded-full overflow-hidden relative">
                <motion.div
                    className="h-full rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    style={{ backgroundColor: color }}
                />
            </div>
            <span className="w-10 text-right text-xs font-bold text-[var(--text-color)]">
                {Math.round(value * 10) / 10}
            </span>
        </div>
    );
};

// Карточка сравнения одного предмета
const CompareSubjectCard = ({ subjectName, usersData, colors }) => {
    const [expanded, setExpanded] = useState(false);

    // Общие баллы каждого юзера по этому предмету
    const totals = usersData.map(u => {
        const subj = u.points.find(p => p['Дисциплина'] === subjectName);
        return {
            fio: u.fio,
            tgId: u.tg_id,
            total: subj?.fields?.['Всего баллов (Макс. 100)'] ?? 0,
            fields: subj?.fields ?? {},
        };
    });

    const maxTotal = Math.max(...totals.map(t => t.total));
    const sorted = [...totals].sort((a, b) => b.total - a.total);

    // Цвет рамки по лидеру
    const leaderScore = sorted[0]?.total ?? 0;
    const borderColor = leaderScore >= 40 ? '#22c55e' : leaderScore >= 70 ? '#3b82f6' : leaderScore >= 50 ? '#eab308' : '#ef4444';

    // Детализация: общие категории (кроме "Всего баллов")
    const allCategoryKeys = new Set();
    usersData.forEach(u => {
        const subj = u.points.find(p => p['Дисциплина'] === subjectName);
        if (subj?.fields) {
            Object.keys(subj.fields).forEach(k => {
                if (k !== 'Всего баллов (Макс. 100)') allCategoryKeys.add(k);
            });
        }
    });

    return (
        <motion.div
            layout
            className="glass rounded-2xl p-4 mb-3 border shadow-sm"
            style={{ borderColor }}
        >
            {/* Subject name */}
            <h3 className="text-base font-bold text-[var(--text-color)] mb-3">{subjectName}</h3>

            {/* Total bars */}
            {sorted.map((item) => {
                const colorIdx = usersData.findIndex(u => u.tg_id === item.tgId);
                return (
                    <CompareBar
                        key={item.tgId}
                        value={item.total}
                        max={100}
                        color={colors[colorIdx]}
                        fio={item.fio}
                        isLeader={item.total === maxTotal && item.total > 0}
                    />
                );
            })}

            {/* Expand details */}
            {allCategoryKeys.size > 0 && (
                <motion.button
                    whileTap={{ scale: 0.97 }}
                    className="mt-2 text-xs px-3 py-1.5 rounded-lg bg-[var(--button-color)]/10 text-[var(--button-color)] font-medium flex items-center mx-auto"
                    onClick={() => setExpanded(!expanded)}
                >
                    {expanded ? 'Скрыть' : 'Подробнее'}
                    <motion.div animate={{ rotate: expanded ? 180 : 0 }} className="ml-1">
                        <ChevronDown size={14} />
                    </motion.div>
                </motion.button>
            )}

            <AnimatePresence>
                {expanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="overflow-hidden"
                    >
                        {[...allCategoryKeys].map(catKey => {
                            const match = catKey.match(/\(Макс\.\s*(\d+)\)/);
                            const catMax = match ? parseInt(match[1]) : 100;
                            const catName = catKey.replace(/\s*\(Макс\.\s*\d+\)/, '');

                            return (
                                <div key={catKey} className="mt-3">
                                    <p className="text-xs font-semibold text-[var(--hint-color)] mb-1.5">{catName} (макс. {catMax})</p>
                                    {usersData.map((u, idx) => {
                                        const subj = u.points.find(p => p['Дисциплина'] === subjectName);
                                        const val = subj?.fields?.[catKey];
                                        const now = typeof val === 'object' ? val.now : (val ?? 0);

                                        return (
                                            <CompareBar
                                                key={u.tg_id}
                                                value={now}
                                                max={catMax}
                                                color={colors[idx]}
                                                fio={u.fio}
                                                isLeader={false}
                                            />
                                        );
                                    })}
                                </div>
                            );
                        })}
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

// Сводная таблица лидеров
const LeaderSummary = ({ usersData, colors, allSubjects }) => {
    // Считаем: средний балл, кол-во автоматов, лидерств по предметам
    const stats = usersData.map((u, idx) => {
        let totalSum = 0;
        let count = 0;
        let autoPass = 0;
        let leads = 0;

        allSubjects.forEach(subj => {
            const s = u.points.find(p => p['Дисциплина'] === subj);
            const total = s?.fields?.['Всего баллов (Макс. 100)'] ?? 0;
            totalSum += total;
            count++;
            if (total >= 40) autoPass++;

            // Кто лидер по этому предмету
            const scores = usersData.map(uu => {
                const ss = uu.points.find(p => p['Дисциплина'] === subj);
                return ss?.fields?.['Всего баллов (Макс. 100)'] ?? 0;
            });
            const maxScore = Math.max(...scores);
            if (total === maxScore && total > 0) leads++;
        });

        return {
            fio: u.fio,
            tgId: u.tg_id,
            avg: count > 0 ? totalSum / count : 0,
            autoPass,
            leads,
            color: colors[idx],
        };
    });

    const sortedByAvg = [...stats].sort((a, b) => b.avg - a.avg);

    return (
        <div className="glass rounded-2xl p-4 mb-4 border border-[var(--button-color)] bg-gradient-to-br from-blue-500/5 to-purple-500/5">
            <div className="flex items-center gap-2 mb-4">
                <Trophy size={20} className="text-yellow-500" />
                <h3 className="font-bold text-[var(--text-color)]">Итоги сравнения</h3>
            </div>

            <div className="space-y-3">
                {sortedByAvg.map((s, rank) => (
                    <div key={s.tgId} className="flex items-center gap-3">
                        {/* Rank */}
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                            rank === 0 ? 'bg-yellow-500/20 text-yellow-600' :
                            rank === 1 ? 'bg-gray-300/20 text-gray-500' :
                            rank === 2 ? 'bg-orange-400/20 text-orange-600' :
                            'bg-white/10 text-[var(--hint-color)]'
                        }`}>
                            {rank + 1}
                        </div>

                        {/* Color dot + name */}
                        <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
                        <span className="text-sm font-medium text-[var(--text-color)] flex-1 truncate">{shortName(s.fio)}</span>

                        {/* Stats */}
                        <div className="flex items-center gap-3 flex-shrink-0">
                            <div className="text-right">
                                <p className="text-xs text-[var(--hint-color)]">Средний</p>
                                <p className="text-sm font-bold" style={{ color: s.color }}>{s.avg.toFixed(1)}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-xs text-[var(--hint-color)]">Автоматы</p>
                                <p className="text-sm font-bold text-green-500">{s.autoPass}</p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

// Основной экран сравнения
const ComparePointsScreen = ({ initData, onBack }) => {
    const [step, setStep] = useState('select'); // 'select' | 'loading' | 'compare'
    const [compareData, setCompareData] = useState(null);
    const [error, setError] = useState(null);

    const handleSelectUsers = async (userIds) => {
        setStep('loading');
        setError(null);
        try {
            const data = await pointsService.comparePoints(initData, userIds);
            if (!data.users || data.users.length < 2) {
                setError('Не удалось получить данные для сравнения. Убедитесь, что выбранные студенты имеют баллы.');
                setStep('select');
                return;
            }
            setCompareData(data);
            setStep('compare');
        } catch (e) {
            console.error('Compare error:', e);
            setError(e.message || 'Ошибка при сравнении');
            setStep('select');
        }
    };

    // Все предметы из всех пользователей
    const allSubjects = useMemo(() => {
        if (!compareData?.users) return [];
        const subjects = new Set();
        compareData.users.forEach(u => {
            (u.points || []).forEach(p => {
                if (p['Дисциплина']) subjects.add(p['Дисциплина']);
            });
        });
        return [...subjects].sort();
    }, [compareData]);

    const colors = useMemo(() => {
        if (!compareData?.users) return [];
        return compareData.users.map((_, i) => USER_COLORS[i % USER_COLORS.length]);
    }, [compareData]);

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="p-4 w-full max-w-md mx-auto min-h-screen flex flex-col bg-[var(--bg-color)]"
        >
            {/* Header */}
            <div className="flex items-center mb-4 sticky top-0 z-10 py-2 bg-[var(--bg-color)]/80 backdrop-blur-md -mx-4 px-4">
                <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    className="mr-3 p-2 rounded-full hover:bg-black/5 transition-colors text-[var(--text-color)]"
                    onClick={step === 'compare' ? () => setStep('select') : onBack}
                >
                    <ArrowLeft size={24} />
                </motion.button>
                <h1 className="text-xl font-bold text-[var(--text-color)] flex items-center">
                    <Users className="mr-2 text-[var(--button-color)]" size={24} />
                    {step === 'select' ? 'Выберите студентов' : 'Сравнение баллов'}
                </h1>
            </div>

            {/* Error */}
            <AnimatePresence>
                {error && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mb-4"
                    >
                        <div className="p-3 rounded-xl flex items-center bg-red-500/10 text-red-500 border border-red-500/20">
                            <AlertTriangle size={18} className="mr-2 flex-shrink-0" />
                            <span className="text-sm">{error}</span>
                            <button onClick={() => setError(null)} className="ml-auto">
                                <X size={16} />
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Steps */}
            {step === 'select' && (
                <UserSelectionStep
                    initData={initData}
                    onSelect={handleSelectUsers}
                    onBack={onBack}
                />
            )}

            {step === 'loading' && (
                <div className="flex flex-col items-center justify-center h-64">
                    <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                        className="text-[var(--button-color)] mb-4"
                    >
                        <Loader2 size={48} />
                    </motion.div>
                    <p className="text-[var(--text-color)] font-medium">Загрузка баллов...</p>
                    <p className="text-sm text-[var(--hint-color)] mt-1">Это может занять некоторое время</p>
                </div>
            )}

            {step === 'compare' && compareData && (
                <div className="flex-1 pb-4">
                    {/* Legend */}
                    <div className="flex flex-wrap gap-2 mb-4">
                        {compareData.users.map((u, idx) => (
                            <div key={u.tg_id} className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10">
                                <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: colors[idx] }} />
                                <span className="text-xs font-medium text-[var(--text-color)]">{shortName(u.fio)}</span>
                            </div>
                        ))}
                    </div>

                    {/* Summary */}
                    <LeaderSummary
                        usersData={compareData.users}
                        colors={colors}
                        allSubjects={allSubjects}
                    />

                    {/* Subject cards */}
                    {allSubjects.map(subj => (
                        <CompareSubjectCard
                            key={subj}
                            subjectName={subj}
                            usersData={compareData.users}
                            colors={colors}
                        />
                    ))}
                </div>
            )}
        </motion.div>
    );
};

export default ComparePointsScreen;
