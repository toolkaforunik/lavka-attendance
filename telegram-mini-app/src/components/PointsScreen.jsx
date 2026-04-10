import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, ChevronDown, ChevronUp, ArrowLeft, TrendingUp, Loader2, RefreshCw, Award, BookOpen, Users, Calendar, CheckCircle, XCircle, Clock, ShieldCheck } from 'lucide-react';
import pointsService from '../services/pointsService';

// Компонент прогресс-бара с анимацией
const ProgressBar = ({ value, max, label, color = 'var(--button-color)' }) => {
    const percentage = Math.min(100, (value / max) * 100);

    return (
        <div className="mb-4">
            <div className="flex justify-between mb-1">
                <span className="text-sm font-medium text-[var(--text-color)]">{label}</span>
                <span className="text-sm font-medium text-[var(--text-color)]">{value}/{max}</span>
            </div>
            <div className="h-2 w-full bg-black/5 rounded-full overflow-hidden">
                <motion.div
                    className="h-full rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${percentage}%` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    style={{ backgroundColor: color }}
                />
            </div>
        </div>
    );
};

// Компонент для статуса автомата с иконкой
const AutoPassStatus = ({ hasAutoPass }) => {
    return (
        <motion.div
            className={`mt-3 flex items-center px-3 py-2 rounded-xl inline-flex border ${
                hasAutoPass 
                ? 'bg-green-500/10 text-green-600 border-green-500/20' 
                : 'bg-red-500/10 text-red-600 border-red-500/20'
            }`}
        >
            {hasAutoPass ? (
                <TrendingUp size={16} className="mr-2" />
            ) : (
                <AlertTriangle size={16} className="mr-2" />
            )}
            <span className="font-bold text-sm">
                {hasAutoPass ? 'Автомат есть' : 'Автомата нет'}
            </span>
        </motion.div>
    );
};

// Компонент карточки дисциплины
const SubjectCard = ({ subject, index }) => {
    const [expanded, setExpanded] = useState(false);
    const totalPoints = subject.fields["Всего баллов (Макс. 100)"];
    const hasAutoPass = totalPoints >= 40;

    // Определяем цвет и градиент карточки на основе общего балла и наличия автомата
    const getCardStyles = () => {
        if (hasAutoPass) {
            return {
                borderColor: '#22c55e',
                pointsColor: '#22c55e',
                bgClass: 'bg-gradient-to-br from-green-500/5 to-green-500/5'
            };
        }
        if (totalPoints >= 85) {
            return {
                borderColor: '#22c55e',
                pointsColor: '#22c55e',
                bgClass: 'bg-gradient-to-br from-green-500/5 to-green-500/5'
            };
        }
        if (totalPoints >= 70) {
            return {
                borderColor: '#3b82f6',
                pointsColor: '#3b82f6',
                bgClass: 'bg-gradient-to-br from-blue-500/5 to-blue-500/5'
            };
        }
        if (totalPoints >= 50) {
            return {
                borderColor: '#eab308',
                pointsColor: '#eab308',
                bgClass: 'bg-gradient-to-br from-yellow-500/5 to-yellow-500/5'
            };
        }
        return {
            borderColor: '#ef4444',
            pointsColor: '#ef4444',
            bgClass: 'bg-gradient-to-br from-red-500/5 to-red-500/5'
        };
    };

    const styles = getCardStyles();

    return (
        <motion.div
            layout
            className={`glass rounded-2xl p-5 mb-4 border shadow-sm hover:shadow-md transition-all ${styles.bgClass}`}
            style={{ borderColor: styles.borderColor }}
        >
            {/* Основная информация: предмет и общие баллы */}
            <div className="flex justify-between items-start gap-4">
                <div className="flex items-start gap-3">
                    <div 
                        className="p-2 rounded-xl mt-1 border"
                        style={{ 
                            backgroundColor: styles.pointsColor + '15',
                            borderColor: styles.pointsColor + '30'
                        }}
                    >
                        <BookOpen size={20} style={{ color: styles.pointsColor }} />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-[var(--text-color)] leading-tight mb-1">
                            {subject.Дисциплина}
                        </h3>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-[var(--hint-color)]">Всего баллов:</span>
                            <span
                                className="text-xl font-bold"
                                style={{ color: styles.pointsColor }}
                            >
                                {totalPoints}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Индикатор автомата */}
            <div className="flex justify-between items-center mt-2">
                <AutoPassStatus hasAutoPass={hasAutoPass} />
                
                <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="mt-3 text-sm px-4 py-2 rounded-xl bg-[var(--button-color)] text-white shadow-lg shadow-blue-500/20 flex items-center font-medium"
                    onClick={() => setExpanded(!expanded)}
                >
                    {expanded ? 'Скрыть' : 'Подробнее'}
                    <motion.div
                        animate={{ rotate: expanded ? 180 : 0 }}
                        transition={{ duration: 0.2 }}
                        className="ml-2"
                    >
                        <ChevronDown size={16} />
                    </motion.div>
                </motion.button>
            </div>

            {/* Расширенное представление с детализацией баллов */}
            <AnimatePresence>
                {expanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: "easeInOut" }}
                        className="overflow-hidden"
                    >
                        <div className="pt-4 mt-4 border-t border-black/5">
                            {Object.entries(subject.fields).map(([key, value]) => {
                                if (key === "Всего баллов (Макс. 100)") return null;
                                return (
                                    <ProgressBar
                                        key={key}
                                        label={key}
                                        value={value.now}
                                        max={value.max}
                                        color={styles.borderColor}
                                    />
                                );
                            })}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

// Компонент отображения счетчика автоматов
const AutoPassCounter = ({ count, total }) => {
    const percentage = Math.round((count / total) * 100) || 0;

    return (
        <motion.div
            className="mb-6 p-5 rounded-2xl shadow-sm glass border border-[var(--button-color)] bg-gradient-to-br from-blue-500/5 to-blue-500/5"
        >
            <div className="flex justify-between items-center mb-3">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-[var(--button-color)] text-white shadow-lg shadow-blue-500/30">
                        <Award size={24} />
                    </div>
                    <div>
                        <p className="font-bold text-[var(--text-color)]">
                            Автоматов
                        </p>
                        <p className="text-xs text-[var(--hint-color)]">
                            Прогноз на семестр
                        </p>
                    </div>
                </div>
                <div className="text-right">
                    <p className="font-bold text-2xl text-[var(--button-color)]">
                        {count} <span className="text-sm font-normal text-[var(--text-color)]">/ {total}</span>
                    </p>
                </div>
            </div>

            <div className="h-3 w-full bg-black/5 rounded-full overflow-hidden relative">
                <motion.div
                    className="h-full rounded-full bg-[var(--button-color)]"
                    initial={{ width: 0 }}
                    animate={{ width: `${percentage}%` }}
                    transition={{ duration: 1, delay: 0.2 }}
                />
            </div>
            <p className="text-right text-xs mt-1.5 font-bold text-[var(--button-color)]">
                {percentage}% получено
            </p>
        </motion.div>
    );
};

// Утилита: пересчёт балла с учётом выбранных будущих пар
const calcForecastScore = (present, excused, totalLessons, futureLessons) => {
    const futureAttending = futureLessons.filter(l => l.will_attend).length;
    const totalPresent = present + futureAttending;
    const denominator = totalLessons - excused;
    if (denominator <= 0) return 30;
    return Math.round(((30 / denominator) * totalPresent) * 100) / 100;
};

// Форматирование даты "2026-04-14" → "14 апр, пн"
const DAY_NAMES = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const MONTH_NAMES = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const formatLessonDate = (dateStr) => {
    try {
        const d = new Date(dateStr + 'T00:00:00');
        return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]}, ${DAY_NAMES[d.getDay()]}`;
    } catch { return dateStr; }
};

// Мини-статус иконка для прогноза
const ForecastStatusBadge = ({ count, icon: Icon, color, label }) => (
    <div className="flex flex-col items-center gap-1">
        <div
            className="p-1.5 rounded-lg border"
            style={{ backgroundColor: color + '15', borderColor: color + '30' }}
        >
            <Icon size={14} style={{ color }} />
        </div>
        <span className="text-lg font-bold" style={{ color }}>{count}</span>
        <span className="text-[10px] text-[var(--hint-color)] leading-tight">{label}</span>
    </div>
);

// Тогл-кнопка для будущего занятия
const FutureLessonToggle = ({ lesson, onToggle }) => {
    const active = lesson.will_attend;
    return (
        <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={onToggle}
            className={`w-full flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                active
                    ? 'bg-green-500/10 border-green-500/30'
                    : 'bg-black/[0.02] border-black/5 hover:border-black/10'
            }`}
        >
            <div className="flex items-center gap-2.5">
                <div className={`w-5 h-5 rounded-md flex items-center justify-center border-2 transition-all ${
                    active ? 'bg-green-500 border-green-500' : 'border-black/20'
                }`}>
                    {active && <CheckCircle size={13} className="text-white" />}
                </div>
                <div className="text-left">
                    <span className="text-sm font-medium text-[var(--text-color)]">
                        {formatLessonDate(lesson.date)}
                    </span>
                    <span className="text-xs text-[var(--hint-color)] ml-1.5">
                        {lesson.time}
                    </span>
                </div>
            </div>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                active
                    ? 'bg-green-500/20 text-green-600'
                    : 'bg-black/5 text-[var(--hint-color)]'
            }`}>
                {lesson.type}
            </span>
        </motion.button>
    );
};

// Карточка прогноза по одному предмету (интерактивная)
const ForecastCard = ({ item, index, onUpdateFuture }) => {
    const [expanded, setExpanded] = useState(false);

    const futureLessons = item.future_lessons || [];
    const score = calcForecastScore(item.present, item.excused, item.total_lessons, futureLessons);
    const percentage = Math.min(100, (score / item.max_score) * 100);
    const futureAttending = futureLessons.filter(l => l.will_attend).length;

    const getScoreColor = () => {
        if (percentage >= 80) return '#22c55e';
        if (percentage >= 60) return '#3b82f6';
        if (percentage >= 40) return '#eab308';
        return '#ef4444';
    };
    const scoreColor = getScoreColor();

    const handleToggleLesson = (lessonIdx) => {
        const updated = futureLessons.map((l, i) =>
            i === lessonIdx ? { ...l, will_attend: !l.will_attend } : l
        );
        onUpdateFuture(index, updated);
    };

    const setAllFuture = (value) => {
        const updated = futureLessons.map(l => ({ ...l, will_attend: value }));
        onUpdateFuture(index, updated);
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className="glass rounded-xl p-4 mb-3 border"
            style={{ borderColor: scoreColor + '30' }}
        >
            {/* Заголовок: предмет + балл */}
            <div className="flex justify-between items-center mb-2">
                <h4 className="text-sm font-semibold text-[var(--text-color)] flex-1 mr-3 leading-tight">
                    {item.subject}
                </h4>
                <div className="flex items-center gap-1.5 shrink-0">
                    <motion.span
                        key={score}
                        initial={{ scale: 1.2, opacity: 0.5 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="text-xl font-bold"
                        style={{ color: scoreColor }}
                    >
                        {score}
                    </motion.span>
                    <span className="text-xs text-[var(--hint-color)]">/ {item.max_score}</span>
                </div>
            </div>

            {/* Прогресс-бар */}
            <div className="h-1.5 w-full bg-black/5 rounded-full overflow-hidden mb-2">
                <motion.div
                    className="h-full rounded-full"
                    animate={{ width: `${percentage}%` }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                    style={{ backgroundColor: scoreColor }}
                />
            </div>

            {/* Статистика */}
            <div className="flex justify-around py-2">
                <ForecastStatusBadge count={item.present + futureAttending} icon={CheckCircle} color="#22c55e" label="Был/Пойду" />
                <ForecastStatusBadge count={item.absent + (futureLessons.length - futureAttending)} icon={XCircle} color="#ef4444" label="Пропуск" />
                <ForecastStatusBadge count={item.excused} icon={ShieldCheck} color="#3b82f6" label="Уваж." />
            </div>

            {/* Раскрытие: будущие пары */}
            {futureLessons.length > 0 && (
                <>
                    <button
                        className="w-full flex items-center justify-center gap-1.5 text-xs font-medium text-purple-500 hover:text-purple-700 transition-colors pt-1"
                        onClick={() => setExpanded(!expanded)}
                    >
                        <Calendar size={12} />
                        {expanded ? 'Скрыть расписание' : `Запланировать (${futureLessons.length} пар)`}
                        <motion.div
                            animate={{ rotate: expanded ? 180 : 0 }}
                            transition={{ duration: 0.2 }}
                        >
                            <ChevronDown size={12} />
                        </motion.div>
                    </button>

                    <AnimatePresence>
                        {expanded && (
                            <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                            >
                                <div className="pt-3 mt-2 border-t border-black/5">
                                    {/* Быстрые кнопки */}
                                    <div className="flex gap-2 mb-3">
                                        <button
                                            onClick={() => setAllFuture(true)}
                                            className="flex-1 text-xs py-1.5 rounded-lg bg-green-500/10 text-green-600 border border-green-500/20 font-medium hover:bg-green-500/20 transition-colors"
                                        >
                                            Пойду на все
                                        </button>
                                        <button
                                            onClick={() => setAllFuture(false)}
                                            className="flex-1 text-xs py-1.5 rounded-lg bg-red-500/10 text-red-600 border border-red-500/20 font-medium hover:bg-red-500/20 transition-colors"
                                        >
                                            Сбросить
                                        </button>
                                    </div>

                                    {/* Список будущих пар */}
                                    <div className="flex flex-col gap-1.5">
                                        {futureLessons.map((lesson, i) => (
                                            <FutureLessonToggle
                                                key={`${lesson.date}-${lesson.time}-${i}`}
                                                lesson={lesson}
                                                onToggle={() => handleToggleLesson(i)}
                                            />
                                        ))}
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </>
            )}

            {futureLessons.length === 0 && (
                <p className="text-[10px] text-[var(--hint-color)] text-center pt-1">
                    Все занятия прошли — это финальный балл
                </p>
            )}
        </motion.div>
    );
};

// Секция прогноза посещаемости
const AttendanceForecastSection = ({ initData }) => {
    const [forecast, setForecast] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [expanded, setExpanded] = useState(false);

    const loadForecast = useCallback(async () => {
        if (forecast !== null || loading) return;
        setLoading(true);
        setError(null);
        try {
            const data = await pointsService.getAttendanceForecast(initData);
            setForecast(data);
        } catch (err) {
            console.error("Error loading attendance forecast:", err);
            setError(err.message || 'Не удалось загрузить прогноз');
        } finally {
            setLoading(false);
        }
    }, [initData, forecast, loading]);

    const handleToggle = () => {
        if (!expanded && forecast === null && !loading) {
            loadForecast();
        }
        setExpanded(!expanded);
    };

    // Обновить future_lessons для конкретного предмета
    const handleUpdateFuture = useCallback((subjectIndex, updatedLessons) => {
        setForecast(prev => prev.map((item, i) =>
            i === subjectIndex ? { ...item, future_lessons: updatedLessons } : item
        ));
    }, []);

    // Пересчитываем средний балл с учётом тогглов
    const avgScore = forecast && forecast.length > 0
        ? (forecast.reduce((sum, item) => {
            return sum + calcForecastScore(item.present, item.excused, item.total_lessons, item.future_lessons || []);
        }, 0) / forecast.length).toFixed(1)
        : 0;

    return (
        <motion.div
            className="mb-6 rounded-2xl shadow-sm glass border border-purple-500/20 bg-gradient-to-br from-purple-500/5 to-indigo-500/5 overflow-hidden"
        >
            {/* Заголовок секции (всегда видим) */}
            <button
                className="w-full p-5 flex justify-between items-center"
                onClick={handleToggle}
            >
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-purple-500 text-white shadow-lg shadow-purple-500/30">
                        <Calendar size={24} />
                    </div>
                    <div className="text-left">
                        <p className="font-bold text-[var(--text-color)]">
                            Прогноз посещаемости
                        </p>
                        <p className="text-xs text-[var(--hint-color)]">
                            Планируй посещения — считай баллы
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {forecast && !expanded && (
                        <span className="text-lg font-bold text-purple-500">
                            ~{avgScore}
                        </span>
                    )}
                    <motion.div
                        animate={{ rotate: expanded ? 180 : 0 }}
                        transition={{ duration: 0.2 }}
                        className="text-[var(--hint-color)]"
                    >
                        <ChevronDown size={20} />
                    </motion.div>
                </div>
            </button>

            {/* Раскрывающийся контент */}
            <AnimatePresence>
                {expanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: "easeInOut" }}
                        className="overflow-hidden"
                    >
                        <div className="px-5 pb-5">
                            {/* Средний балл */}
                            {forecast && forecast.length > 0 && (
                                <motion.div
                                    key={avgScore}
                                    initial={{ scale: 0.98 }}
                                    animate={{ scale: 1 }}
                                    className="mb-4 p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-between"
                                >
                                    <span className="text-sm text-[var(--text-color)]">Средний балл</span>
                                    <span className="text-xl font-bold text-purple-500">{avgScore} / 30</span>
                                </motion.div>
                            )}

                            {loading && (
                                <div className="flex flex-col items-center justify-center py-8">
                                    <motion.div
                                        animate={{ rotate: 360 }}
                                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                                        className="text-purple-500 mb-3"
                                    >
                                        <Loader2 size={32} />
                                    </motion.div>
                                    <p className="text-sm text-[var(--hint-color)]">Считаем баллы...</p>
                                    <p className="text-xs text-[var(--hint-color)] mt-1">Это может занять немного времени</p>
                                </div>
                            )}

                            {error && (
                                <div className="text-center py-4">
                                    <p className="text-sm text-red-500 mb-3">{error}</p>
                                    <button
                                        className="text-sm px-4 py-2 rounded-xl bg-purple-500 text-white font-medium"
                                        onClick={() => { setForecast(null); setError(null); loadForecast(); }}
                                    >
                                        Повторить
                                    </button>
                                </div>
                            )}

                            {forecast && forecast.length === 0 && (
                                <p className="text-center text-sm text-[var(--hint-color)] py-4">
                                    Нет данных о посещаемости
                                </p>
                            )}

                            {forecast && forecast.length > 0 && (
                                <div>
                                    {forecast.map((item, index) => (
                                        <ForecastCard
                                            key={item.subject}
                                            item={item}
                                            index={index}
                                            onUpdateFuture={handleUpdateFuture}
                                        />
                                    ))}

                                    <p className="text-[10px] text-[var(--hint-color)] text-center mt-2 leading-relaxed">
                                        Формула: 30 / (всего - уваж.) * посещения
                                        <br />
                                        Отмечай будущие пары — балл пересчитается
                                    </p>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

// Анимированный компонент загрузки
const LoadingSpinner = () => {
    return (
        <div className="flex flex-col items-center justify-center h-64">
            <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                className="text-[var(--button-color)] mb-4"
            >
                <Loader2 size={48} />
            </motion.div>
            <p className="text-[var(--text-color)] font-medium">Загрузка баллов...</p>
        </div>
    );
};

const PointsScreen = ({ initData, onBack, onApiError, onCompare }) => {
    const [points, setPoints] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchPoints = async () => {
            try {
                setLoading(true);
                const data = await pointsService.getPoints(initData);
                setPoints(data);
            } catch (err) {
                console.error("Error fetching points:", err);

                const errorStr = String(err);
                if (errorStr.includes("SUBSCRIPTION_ERROR")) {
                    if (onApiError && onApiError(err)) {
                        return;
                    }
                }

                if (errorStr.includes("Прокси не хватает. Оформи подписку")) {
                    if (onApiError && onApiError(new Error("SUBSCRIPTION_ERROR: Прокси не хватает. Оформите подписку для просмотра баллов"))) {
                        return;
                    }
                }

                setError(err.message || 'Не удалось загрузить данные по баллам');
            } finally {
                setLoading(false);
            }
        };

        fetchPoints();
    }, [initData, onApiError]);

    // Подсчитываем количество предметов с автоматом
    const autoPassCount = points.filter(subject =>
        subject.fields["Всего баллов (Макс. 100)"] >= 40
    ).length;

    // Для отображения во время загрузки
    if (loading) {
        return (
            <div className="p-4 w-full max-w-md mx-auto min-h-screen flex flex-col bg-[var(--bg-color)]">
                <div className="flex items-center mb-6 py-2">
                    <button className="mr-3 p-2 rounded-full bg-black/5 text-[var(--text-color)]">
                        <ArrowLeft size={20} />
                    </button>
                    <h1 className="text-xl font-bold text-[var(--text-color)]">Мои баллы (БРС)</h1>
                </div>
                <LoadingSpinner />
            </div>
        );
    }

    // Для отображения ошибки
    if (error) {
        return (
            <div className="p-4 w-full max-w-md mx-auto min-h-screen flex flex-col justify-center items-center bg-[var(--bg-color)]">
                <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="glass rounded-2xl shadow-lg p-8 w-full flex flex-col items-center border border-red-500/20 bg-gradient-to-br from-red-500/5 to-red-500/5"
                >
                    <div className="mb-6 p-4 rounded-full bg-red-500/10 text-red-500">
                        <AlertTriangle size={48} />
                    </div>

                    <h2 className="text-xl font-bold text-center mb-4 text-[var(--text-color)]">
                        Ошибка загрузки
                    </h2>

                    <p className="text-center mb-8 text-[var(--hint-color)]">
                        {error}
                    </p>

                    <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className="w-full rounded-xl shadow-lg p-3.5 flex items-center justify-center mb-3 bg-[var(--button-color)] text-white font-medium"
                        onClick={() => window.location.reload()}
                    >
                        <RefreshCw size={18} className="mr-2" />
                        Попробовать снова
                    </motion.button>

                    <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className="w-full rounded-xl p-3.5 flex items-center justify-center text-[var(--text-color)] hover:bg-black/5 transition-colors"
                        onClick={onBack}
                    >
                        Вернуться назад
                    </motion.button>
                </motion.div>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="p-4 w-full max-w-md mx-auto min-h-screen flex flex-col bg-[var(--bg-color)]"
        >
            {/* Заголовок с кнопкой назад */}
            <div className="flex items-center justify-between mb-6 sticky top-0 z-10 py-2 bg-[var(--bg-color)]/80 backdrop-blur-md -mx-4 px-4">
                <div className="flex items-center">
                    <motion.button
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        className="mr-3 p-2 rounded-full hover:bg-black/5 transition-colors text-[var(--text-color)]"
                        onClick={onBack}
                    >
                        <ArrowLeft size={24} />
                    </motion.button>
                    <h1 className="text-2xl font-bold text-[var(--text-color)] flex items-center">
                        <Award className="mr-2 text-[var(--button-color)]" size={28} />
                        Мои баллы
                    </h1>
                </div>
                {onCompare && (
                    <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--button-color)] text-white text-sm font-medium shadow-lg shadow-blue-500/20"
                        onClick={onCompare}
                    >
                        <Users size={16} />
                        Сравнить
                    </motion.button>
                )}
            </div>

            {/* Счетчик автоматов */}
            <AutoPassCounter count={autoPassCount} total={points.length} />

            {/* Прогноз баллов за посещаемость */}
            <AttendanceForecastSection initData={initData} />

            {/* Карточки с предметами и баллами */}
            <div className="flex-grow pb-4">
                {points.length === 0 ? (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-center p-10 rounded-2xl glass border border-black/5 text-[var(--hint-color)]"
                    >
                        <p>Нет данных о баллах</p>
                    </motion.div>
                ) : (
                    points.map((subject, index) => (
                        <SubjectCard key={index} subject={subject} index={index} />
                    ))
                )}
            </div>
        </motion.div>
    );
};

export default PointsScreen;
